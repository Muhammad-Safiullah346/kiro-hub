/**
 * Environment variable schema + validation.
 *
 * Two surfaces:
 *  - clientEnv: NEXT_PUBLIC_* vars safe to expose to the browser.
 *  - serverEnv: secrets that must never reach the client bundle.
 *
 * Validation is lazy (called on first access) so that `next build` does not
 * fail when secrets are absent in CI; runtime route handlers will throw a
 * clear error if a required secret is missing when actually used.
 */
import { z } from "zod";

const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const serverSchema = z.object({
  // 32-byte (base64 or hex) key used to encrypt stored Render API tokens at rest.
  CREDENTIAL_ENCRYPTION_KEY: z.string().min(16).optional(),
  // The public kiro-gateway fork users' services are built from.
  GATEWAY_REPO_URL: z
    .string()
    .url()
    .default("https://github.com/Muhammad-Safiullah346/kiro-gateway.git"),
  GATEWAY_REPO_BRANCH: z.string().default("main"),
});

export type ClientEnv = z.infer<typeof clientSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

let _clientEnv: ClientEnv | null = null;
let _serverEnv: ServerEnv | null = null;

export function getClientEnv(): ClientEnv {
  if (_clientEnv) return _clientEnv;
  const parsed = clientSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      "Invalid public environment variables: " +
        JSON.stringify(parsed.error.flatten().fieldErrors),
    );
  }
  _clientEnv = parsed.data;
  return _clientEnv;
}

export function getServerEnv(): ServerEnv {
  if (_serverEnv) return _serverEnv;
  const parsed = serverSchema.safeParse({
    CREDENTIAL_ENCRYPTION_KEY: process.env.CREDENTIAL_ENCRYPTION_KEY,
    GATEWAY_REPO_URL: process.env.GATEWAY_REPO_URL,
    GATEWAY_REPO_BRANCH: process.env.GATEWAY_REPO_BRANCH,
  });
  if (!parsed.success) {
    throw new Error(
      "Invalid server environment variables: " +
        JSON.stringify(parsed.error.flatten().fieldErrors),
    );
  }
  _serverEnv = parsed.data;
  return _serverEnv;
}
