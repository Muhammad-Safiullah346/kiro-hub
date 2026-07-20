"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProvider } from "@/lib/providers";
import { type ProviderId } from "@/lib/providers/types";
import {
  decryptAccountToken,
  getCloudAccount,
  getGateway,
} from "@/lib/data/gateways";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has expired. Please log in again." as const };
  return { supabase, user };
}

/** Resolve a gateway + its decrypted provider token (owner-scoped via RLS). */
async function resolveGatewayToken(gatewayId: string) {
  const gw = await getGateway(gatewayId);
  if (!gw) return { error: "Gateway not found." as const };
  const account = await getCloudAccount(gw.provider as ProviderId);
  if (!account) return { error: "Cloud account missing for this gateway." as const };
  let token: string;
  try {
    token = decryptAccountToken(account);
  } catch {
    return { error: "Stored cloud credential could not be read." as const };
  }
  const adapter = getProvider(gw.provider as ProviderId);
  return { gw, token, adapter };
}

const idSchema = z.object({ gatewayId: z.string().uuid() });

// Delete accepts an optional force flag: when the provider call fails (e.g. a
// stale/revoked token, or the service was already deleted in the provider's
// dashboard), the user can choose to remove the gateway from our dashboard
// anyway. Other actions reuse idSchema and ignore the extra field.
const deleteSchema = z.object({
  gatewayId: z.string().uuid(),
  force: z.boolean().optional(),
});

/** Refresh status + url + usage from the provider and sync the DB row. */
export async function refreshGateway(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ status: string; url: string | null; usageFraction: number | null }>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid gateway id." };

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase } = auth;
  const resolved = await resolveGatewayToken(parsed.data.gatewayId);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const { gw, token, adapter } = resolved;

  try {
    const ref = await adapter.getStatus(token, gw.service_id);
    let usageFraction: number | null = gw.usage_fraction;
    try {
      const usage = await adapter.getUsage(token, gw.service_id);
      usageFraction = usage.fractionUsed;
    } catch {
      // usage is best-effort
    }

    await supabase
      .from("gateways")
      .update({
        status: ref.status,
        url: ref.url || gw.url,
        usage_fraction: usageFraction,
      })
      .eq("id", gw.id);

    revalidatePath("/dashboard");
    return {
      ok: true,
      data: { status: ref.status, url: ref.url || gw.url, usageFraction },
    };
  } catch (err) {
    return { ok: false, error: `Could not refresh: ${(err as Error).message}` };
  }
}

/** Resume/wake a suspended or sleeping gateway. */
export async function startGateway(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid gateway id." };

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase } = auth;
  const resolved = await resolveGatewayToken(parsed.data.gatewayId);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const { gw, token, adapter } = resolved;

  try {
    await adapter.resume(token, gw.service_id);
    await supabase.from("gateways").update({ status: "live" }).eq("id", gw.id);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Could not start: ${(err as Error).message}` };
  }
}

/** Explicitly suspend (stop) a gateway to guarantee zero free-tier usage. */
export async function stopGateway(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid gateway id." };

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase } = auth;
  const resolved = await resolveGatewayToken(parsed.data.gatewayId);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const { gw, token, adapter } = resolved;

  try {
    await adapter.suspend(token, gw.service_id);
    await supabase
      .from("gateways")
      .update({ status: "suspended" })
      .eq("id", gw.id);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Could not stop: ${(err as Error).message}` };
  }
}

/**
 * Delete the provider service and remove the gateway row.
 *
 * If the provider call fails (stale/revoked token, or the service was already
 * deleted in the provider's own dashboard), we do NOT silently drop the row —
 * that could orphan a real running service. Instead we return `forceable: true`
 * so the UI can offer "remove from dashboard anyway". A 404/not-found is treated
 * as already-deleted and proceeds straight to row removal.
 */
export async function deleteGateway(
  input: z.infer<typeof deleteSchema>,
): Promise<ActionResult<{ forceable?: boolean }>> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid gateway id." };

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase } = auth;
  const resolved = await resolveGatewayToken(parsed.data.gatewayId);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const { gw, token, adapter } = resolved;

  if (!parsed.data.force) {
    try {
      await adapter.deleteGateway(token, gw.service_id);
    } catch (err) {
      const msg = (err as Error).message;
      // Already gone at the provider → fine, fall through to remove our row.
      if (!/404|not found/i.test(msg)) {
        // Real provider failure — let the user force-remove from the dashboard.
        return {
          ok: false,
          error: `Could not delete at provider: ${msg}`,
          data: { forceable: true },
        };
      }
    }
  }
  // force === true: skip the provider call entirely and just remove the row.

  const { error } = await supabase.from("gateways").delete().eq("id", gw.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  return { ok: true };
}
