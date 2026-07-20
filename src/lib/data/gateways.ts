import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/crypto";
import { type ProviderId } from "@/lib/providers/types";

/**
 * Server-only data access for cloud accounts and gateways.
 * All queries run under the user's session, so RLS enforces ownership.
 */

export interface CloudAccountRow {
  id: string;
  provider: ProviderId;
  account_label: string | null;
  encrypted_token: string;
}

export interface GatewayRow {
  id: string;
  cloud_account_id: string;
  name: string;
  mode: string;
  provider: ProviderId;
  service_id: string;
  url: string | null;
  status: string;
  usage_fraction: number | null;
  created_at: string;
}

/** Fetch the current user's connected cloud account for a provider, if any. */
export async function getCloudAccount(
  provider: ProviderId,
): Promise<CloudAccountRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cloud_accounts")
    .select("id, provider, account_label, encrypted_token")
    .eq("provider", provider)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CloudAccountRow | null) ?? null;
}

/** Decrypt and return the provider API token for a cloud account row. */
export function decryptAccountToken(account: CloudAccountRow): string {
  return decryptSecret(account.encrypted_token);
}

/** List the current user's gateways, newest first. */
export async function listGateways(): Promise<GatewayRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gateways")
    .select(
      "id, cloud_account_id, name, mode, provider, service_id, url, status, usage_fraction, created_at",
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as GatewayRow[]) ?? [];
}

/** Fetch a single gateway by id (RLS scopes to owner). */
export async function getGateway(id: string): Promise<GatewayRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gateways")
    .select(
      "id, cloud_account_id, name, mode, provider, service_id, url, status, usage_fraction, created_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as GatewayRow | null) ?? null;
}
