import { RenderAdapter } from "@/lib/providers/render";
import { MockAdapter } from "@/lib/providers/mock";
import { type ProviderAdapter, type ProviderId } from "@/lib/providers/types";

/**
 * Registry mapping a ProviderId to its adapter. v1 ships Render only;
 * adding Fly/Railway later is a one-line registration here — no consumer
 * code changes, since everything is coded against ProviderAdapter.
 */
const factories: Partial<Record<ProviderId, () => ProviderAdapter>> = {
  render: () => new RenderAdapter(),
  // fly: () => new FlyAdapter(),       // v2
  // railway: () => new RailwayAdapter(), // v2
};

/** Provider ids available in this build. */
export const AVAILABLE_PROVIDERS: ProviderId[] = ["render"];

export function getProvider(id: ProviderId): ProviderAdapter {
  // E2E/local testing escape hatch: run the full flow without a real provider.
  // Guarded by an explicit env flag — NEVER set in production.
  if (process.env.KIRO_E2E_MOCK_PROVIDER === "1") {
    return new MockAdapter();
  }
  const make = factories[id];
  if (!make || !AVAILABLE_PROVIDERS.includes(id)) {
    throw new Error(`Provider "${id}" is not available in this build.`);
  }
  return make();
}
