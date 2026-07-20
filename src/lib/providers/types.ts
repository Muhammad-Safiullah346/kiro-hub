/**
 * Provider-agnostic deployment interface.
 *
 * v1 ships only the Render adapter, but every consumer codes against this
 * interface so that Fly.io / Railway adapters can be added in v2 without
 * touching the deploy-flow or dashboard code.
 *
 * IMPORTANT: adapters never persist secrets. The caller passes the (decrypted)
 * provider API token per call; the Kiro/AWS credential is passed through at
 * create time and set as a provider env var / secret file — never stored here.
 */

export type ProviderId = "render" | "fly" | "railway";

/** Lifecycle state of a deployed gateway, normalized across providers. */
export type GatewayStatus =
  | "creating" // build/deploy in progress
  | "live" // running and reachable
  | "sleeping" // idle-suspended (free tier), wakes on request
  | "suspended" // explicitly stopped by the user
  | "failed" // build or deploy failed
  | "unknown";

/** One credential mode mapped to gateway env vars / secret files. */
export interface GatewayCredentialConfig {
  /** Plain env vars to set on the service (e.g. PROXY_API_KEY, REFRESH_TOKEN). */
  envVars: Record<string, string>;
  /**
   * Files to mount as provider "secret files" — used by file-based modes
   * (KIRO_CREDS_FILE / KIRO_CLI_DB_FILE). Path is the in-container path the
   * gateway env var points at; contents are the file body.
   */
  secretFiles?: Array<{ path: string; contents: string }>;
}

export interface CreateGatewayInput {
  /** Human label shown in the provider dashboard / our UI. */
  name: string;
  /** Public git repo the service builds from (the kiro-gateway fork). */
  repoUrl: string;
  /** Branch to track for auto-deploy on updates. */
  branch: string;
  /** Credential + config mapping for the chosen proxy mode. */
  credentials: GatewayCredentialConfig;
  /** Optional region hint; adapter picks a sensible default otherwise. */
  region?: string;
}

export interface GatewayRef {
  /** Provider-native service id (e.g. Render "srv-..."). */
  serviceId: string;
  /** Public base URL once known (may be empty while creating). */
  url: string;
  status: GatewayStatus;
}

export interface UsageEstimate {
  /** Free-tier instance hours consumed in the current cycle, if known. */
  instanceHoursUsed: number | null;
  /** Free-tier monthly cap (Render = 750), if known. */
  instanceHoursLimit: number | null;
  /** Fraction 0..1 of the cap consumed, or null if unknown. */
  fractionUsed: number | null;
  /** True when usage is close enough to the cap to warrant failover. */
  nearCap: boolean;
}

/**
 * A cloud provider adapter. All methods take the user's decrypted API token;
 * no method stores it. Network base URL is injectable for testing.
 */
export interface ProviderAdapter {
  readonly id: ProviderId;

  /** Verify a token is valid and return the owning account's identifier. */
  verifyToken(token: string): Promise<{ ok: boolean; accountLabel?: string }>;

  /** Create + start a new gateway service. */
  createGateway(token: string, input: CreateGatewayInput): Promise<GatewayRef>;

  /** Current normalized status + URL. */
  getStatus(token: string, serviceId: string): Promise<GatewayRef>;

  /** Resume/wake a suspended or sleeping service. */
  resume(token: string, serviceId: string): Promise<void>;

  /** Explicitly suspend (stop) a service to guarantee zero usage. */
  suspend(token: string, serviceId: string): Promise<void>;

  /** Trigger a redeploy (used for rolling out gateway repo updates). */
  triggerDeploy(token: string, serviceId: string): Promise<void>;

  /** Permanently delete the service. */
  deleteGateway(token: string, serviceId: string): Promise<void>;

  /** Best-effort free-tier usage estimate for near-cap detection. */
  getUsage(token: string, serviceId: string): Promise<UsageEstimate>;
}

/** Raised by adapters for provider API failures, carrying HTTP status. */
export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly providerBody?: unknown,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
