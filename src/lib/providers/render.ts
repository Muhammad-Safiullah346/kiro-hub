import {
  type CreateGatewayInput,
  type GatewayRef,
  type GatewayStatus,
  type ProviderAdapter,
  ProviderError,
  type UsageEstimate,
} from "@/lib/providers/types";

/**
 * Render adapter — talks to the Render REST API v1.
 * https://api-docs.render.com/reference/introduction
 *
 * The base URL is injectable so tests can point at a mock and never hit the
 * network. No secret is ever persisted by this class; the caller supplies the
 * user's decrypted API token per call.
 */

const DEFAULT_BASE_URL = "https://api.render.com/v1";
const RENDER_FREE_HOURS = 750;
const NEAR_CAP_FRACTION = 0.85;

/** Map Render's service/deploy state strings to our normalized status. */
function normalizeStatus(
  suspended: string | undefined,
  deployStatus: string | undefined,
): GatewayStatus {
  if (suspended === "suspended") return "suspended";
  switch (deployStatus) {
    case "live":
    case "deactivated": // last deploy succeeded; service may idle-sleep
      return "live";
    case "created":
    case "queued":
    case "build_in_progress":
    case "update_in_progress":
    case "pre_deploy_in_progress":
      return "creating";
    case "build_failed":
    case "update_failed":
    case "pre_deploy_failed":
    case "canceled":
      return "failed";
    default:
      return "unknown";
  }
}

export class RenderAdapter implements ProviderAdapter {
  readonly id = "render" as const;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts?: { baseUrl?: string; fetchImpl?: typeof fetch }) {
    this.baseUrl = (opts?.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.fetchImpl = opts?.fetchImpl ?? fetch;
  }

  private async request<T>(
    token: string,
    path: string,
    init?: RequestInit,
  ): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(init?.headers ?? {}),
        },
      });
    } catch (cause) {
      throw new ProviderError(
        `Network error calling Render API (${path}): ${(cause as Error).message}`,
      );
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const text = await res.text();
    const body = text ? safeJson(text) : null;

    if (!res.ok) {
      const message =
        (body as { message?: string })?.message ??
        `Render API ${res.status} on ${path}`;
      throw new ProviderError(message, res.status, body);
    }

    return body as T;
  }

  async verifyToken(
    token: string,
  ): Promise<{ ok: boolean; accountLabel?: string }> {
    try {
      // /owners returns the accounts the token can act on.
      const owners = await this.request<
        Array<{ owner: { id: string; name?: string; email?: string } }>
      >(token, "/owners?limit=1");
      const first = owners?.[0]?.owner;
      return {
        ok: true,
        accountLabel: first?.name ?? first?.email ?? first?.id,
      };
    } catch (err) {
      if (err instanceof ProviderError && err.status === 401) {
        return { ok: false };
      }
      throw err;
    }
  }

  async createGateway(
    token: string,
    input: CreateGatewayInput,
  ): Promise<GatewayRef> {
    // Resolve the owner the service will belong to.
    const owners = await this.request<
      Array<{ owner: { id: string } }>
    >(token, "/owners?limit=1");
    const ownerId = owners?.[0]?.owner?.id;
    if (!ownerId) {
      throw new ProviderError("Could not resolve a Render owner for this token.");
    }

    const envVars = Object.entries(input.credentials.envVars).map(
      ([key, value]) => ({ key, value }),
    );

    // Render mounts a secret file named "X" at /etc/secrets/X, so the file
    // NAME must be a bare basename (no "/"). The gateway env var value keeps
    // the full /etc/secrets/<name> mount path (set by credential-modes.ts).
    // The body field is "content" (singular) per Render's API; sending
    // "contents" silently produces an EMPTY file. We send both keys defensively
    // ("content" is the documented one; Render ignores unknown fields).
    const secretFiles = (input.credentials.secretFiles ?? []).map((f) => {
      const name = f.path.split("/").filter(Boolean).pop() ?? f.path;
      return { name, content: f.contents, contents: f.contents };
    });

    const payload = {
      type: "web_service",
      name: input.name,
      ownerId,
      repo: input.repoUrl,
      branch: input.branch,
      autoDeploy: "yes", // roll out fork updates automatically
      serviceDetails: {
        env: "docker",
        region: input.region ?? "oregon",
        plan: "free",
        envSpecificDetails: { dockerfilePath: "./Dockerfile" },
      },
      envVars,
      ...(secretFiles.length ? { secretFiles } : {}),
    };

    const created = await this.request<{
      service?: { id: string; serviceDetails?: { url?: string } };
      id?: string;
    }>(token, "/services", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const serviceId = created.service?.id ?? created.id;
    if (!serviceId) {
      throw new ProviderError(
        "Render did not return a service id on create.",
        undefined,
        created,
      );
    }

    return {
      serviceId,
      url: created.service?.serviceDetails?.url ?? "",
      status: "creating",
    };
  }

  async getStatus(token: string, serviceId: string): Promise<GatewayRef> {
    const svc = await this.request<{
      id: string;
      suspended?: string;
      serviceDetails?: { url?: string };
    }>(token, `/services/${serviceId}`);

    // Latest deploy tells us build/live state.
    let deployStatus: string | undefined;
    try {
      const deploys = await this.request<
        Array<{ deploy: { status: string } }>
      >(token, `/services/${serviceId}/deploys?limit=1`);
      deployStatus = deploys?.[0]?.deploy?.status;
    } catch {
      // Non-fatal — fall back to service-level info.
    }

    return {
      serviceId: svc.id,
      url: svc.serviceDetails?.url ?? "",
      status: normalizeStatus(svc.suspended, deployStatus),
    };
  }

  async resume(token: string, serviceId: string): Promise<void> {
    await this.request<void>(token, `/services/${serviceId}/resume`, {
      method: "POST",
    });
  }

  async suspend(token: string, serviceId: string): Promise<void> {
    await this.request<void>(token, `/services/${serviceId}/suspend`, {
      method: "POST",
    });
  }

  async triggerDeploy(token: string, serviceId: string): Promise<void> {
    await this.request<void>(token, `/services/${serviceId}/deploys`, {
      method: "POST",
      body: JSON.stringify({ clearCache: "do_not_clear" }),
    });
  }

  async deleteGateway(token: string, serviceId: string): Promise<void> {
    await this.request<void>(token, `/services/${serviceId}`, {
      method: "DELETE",
    });
  }

  async getUsage(token: string, serviceId: string): Promise<UsageEstimate> {
    // Render's bandwidth/usage endpoints vary; we estimate from instance-level
    // events when available, else return unknown (UI shows "usage unknown").
    try {
      const usage = await this.request<{
        instanceHours?: number;
      }>(token, `/services/${serviceId}/usage`);
      const used = usage?.instanceHours ?? null;
      const fraction = used === null ? null : used / RENDER_FREE_HOURS;
      return {
        instanceHoursUsed: used,
        instanceHoursLimit: RENDER_FREE_HOURS,
        fractionUsed: fraction,
        nearCap: fraction !== null && fraction >= NEAR_CAP_FRACTION,
      };
    } catch {
      return {
        instanceHoursUsed: null,
        instanceHoursLimit: RENDER_FREE_HOURS,
        fractionUsed: null,
        nearCap: false,
      };
    }
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
