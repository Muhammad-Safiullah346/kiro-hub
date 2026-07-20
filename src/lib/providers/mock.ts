import {
  type CreateGatewayInput,
  type GatewayRef,
  type ProviderAdapter,
  type UsageEstimate,
} from "@/lib/providers/types";

/**
 * In-memory provider adapter for E2E / local testing.
 *
 * Activated ONLY when KIRO_E2E_MOCK_PROVIDER=1 (see getProvider). It lets the
 * full deploy/lifecycle flow run — server action, credential mapping, DB
 * insert, UI rendering — WITHOUT calling a real cloud provider, so tests need
 * no Render token, create no real services, and burn no free-tier quota.
 *
 * NEVER set that env var in production: gateways would not actually deploy.
 */
export class MockAdapter implements ProviderAdapter {
  readonly id = "render" as const;

  async verifyToken(): Promise<{ ok: boolean; accountLabel?: string }> {
    return { ok: true, accountLabel: "Mock Render Account" };
  }

  async createGateway(
    _token: string,
    input: CreateGatewayInput,
  ): Promise<GatewayRef> {
    const slug = input.name.replace(/[^a-z0-9-]/g, "").slice(0, 12) || "mock";
    return {
      serviceId: `srv-mock-${slug}`,
      url: `https://${slug}.onrender.com`,
      status: "creating",
    };
  }

  async getStatus(_token: string, serviceId: string): Promise<GatewayRef> {
    // Always report live so the provisioning auto-poll flips to "Live".
    const slug = serviceId.replace(/^srv-mock-/, "") || "mock";
    return {
      serviceId,
      url: `https://${slug}.onrender.com`,
      status: "live",
    };
  }

  async resume(): Promise<void> {}
  async suspend(): Promise<void> {}
  async triggerDeploy(): Promise<void> {}
  async deleteGateway(): Promise<void> {}

  async getUsage(): Promise<UsageEstimate> {
    return {
      instanceHoursUsed: 120,
      instanceHoursLimit: 750,
      fractionUsed: 120 / 750,
      nearCap: false,
    };
  }
}
