"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import { getProvider } from "@/lib/providers";
import { type ProviderId } from "@/lib/providers/types";
import {
  buildCredentialConfig,
  type CredentialInputs,
  type CredentialModeId,
  CREDENTIAL_MODES,
} from "@/lib/credential-modes";
import {
  decryptAccountToken,
  getCloudAccount,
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

// ---------------------------------------------------------------------------
// Connect a cloud account: verify the provider token, then store it encrypted.
// The token is the ONLY persisted secret (encrypted at rest).
// ---------------------------------------------------------------------------
const connectSchema = z.object({
  provider: z.enum(["render", "fly", "railway"]),
  token: z.string().min(10, "That token looks too short."),
});

export async function connectCloudAccount(
  input: z.infer<typeof connectSchema>,
): Promise<ActionResult<{ accountLabel?: string }>> {
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message };
  }

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase, user } = auth;
  const provider = getProvider(parsed.data.provider as ProviderId);

  // Verify the token works before we store anything.
  let verification;
  try {
    verification = await provider.verifyToken(parsed.data.token);
  } catch (err) {
    return {
      ok: false,
      error: `Could not reach the provider: ${(err as Error).message}`,
    };
  }
  if (!verification.ok) {
    return { ok: false, error: "That API token was rejected by the provider." };
  }

  const encrypted = encryptSecret(parsed.data.token);

  // Upsert (one account per provider per user).
  const { error } = await supabase.from("cloud_accounts").upsert(
    {
      user_id: user.id,
      provider: parsed.data.provider,
      encrypted_token: encrypted,
      account_label: verification.accountLabel ?? null,
    },
    { onConflict: "user_id,provider" },
  );
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  return { ok: true, data: { accountLabel: verification.accountLabel } };
}

// ---------------------------------------------------------------------------
// Deploy a gateway: map credentials -> config, create the provider service,
// persist a gateways row. The Kiro/AWS credential flows through in-memory only.
// ---------------------------------------------------------------------------
const deploySchema = z.object({
  provider: z.enum(["render", "fly", "railway"]),
  mode: z.enum([
    "ide_refresh_token",
    "ide_json_file",
    "cli_sqlite_db",
    "aws_sso_cache",
  ]),
  name: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and dashes only."),
  inputs: z.object({
    values: z.record(z.string()),
    files: z
      .record(
        z.object({
          filename: z.string(),
          contents: z.string(),
          base64: z.boolean().optional(),
        }),
      )
      .optional(),
  }),
});

export async function deployGateway(
  input: z.infer<typeof deploySchema>,
): Promise<ActionResult<{ gatewayId: string; serviceId: string; url: string }>> {
  const parsed = deploySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message };
  }
  const { provider: providerId, mode, name, inputs } = parsed.data;

  const auth = await requireUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { supabase, user } = auth;

  // Must have a connected cloud account.
  const account = await getCloudAccount(providerId as ProviderId);
  if (!account) {
    return {
      ok: false,
      error: "Connect your cloud account before deploying.",
    };
  }

  // Map credentials to gateway env vars / secret files (pure, validated).
  let built;
  try {
    built = buildCredentialConfig(
      mode as CredentialModeId,
      inputs as CredentialInputs,
    );
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }

  let env, token: string;
  try {
    env = getServerEnv();
    token = decryptAccountToken(account);
  } catch (err) {
    return { ok: false, error: `Server configuration error: ${(err as Error).message}` };
  }
  const adapter = getProvider(providerId as ProviderId);

  // Pre-generate the gateway row id (used both for the provider service and the
  // DB row insert below).
  const gatewayId = randomUUID();

  // Create the service on the user's provider.
  let ref;
  try {
    ref = await adapter.createGateway(token, {
      name,
      repoUrl: env.GATEWAY_REPO_URL,
      branch: env.GATEWAY_REPO_BRANCH,
      credentials: built.config,
    });
  } catch (err) {
    return {
      ok: false,
      error: `Deploy failed at the provider: ${(err as Error).message}`,
    };
  }

  // Persist the gateway row (no secrets stored).
  const { data: row, error } = await supabase
    .from("gateways")
    .insert({
      id: gatewayId,
      user_id: user.id,
      cloud_account_id: account.id,
      name,
      mode,
      provider: providerId,
      service_id: ref.serviceId,
      url: ref.url || null,
      status: ref.status,
    })
    .select("id")
    .single();

  if (error) {
    return {
      ok: false,
      error: `Service created (${ref.serviceId}) but saving it failed: ${error.message}`,
    };
  }

  revalidatePath("/dashboard");
  return {
    ok: true,
    data: {
      gatewayId: row.id as string,
      serviceId: ref.serviceId,
      url: ref.url,
    },
  };
}

/** Look up display metadata for a mode (used by the wizard UI). */
export async function getModeMeta(modeId: CredentialModeId) {
  return CREDENTIAL_MODES[modeId];
}
