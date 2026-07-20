import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getServerEnv } from "@/lib/env";

/**
 * Authenticated symmetric encryption (AES-256-GCM) for secrets stored at rest,
 * specifically each user's Render API token.
 *
 * Format of the stored string (all base64, dot-separated):
 *   v1.<iv>.<authTag>.<ciphertext>
 *
 * The key comes from CREDENTIAL_ENCRYPTION_KEY and must decode to 32 bytes.
 * Accepts a 64-char hex string or a base64 string. Generate with:
 *   openssl rand -hex 32
 */

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12; // GCM standard nonce length
const VERSION = "v1";

let cachedKey: Buffer | null = null;

function resolveKey(): Buffer {
  if (cachedKey) return cachedKey;

  const raw = getServerEnv().CREDENTIAL_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      "CREDENTIAL_ENCRYPTION_KEY is not set — cannot encrypt/decrypt secrets. " +
        "Generate one with `openssl rand -hex 32`.",
    );
  }

  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    key = Buffer.from(raw, "hex");
  } else {
    key = Buffer.from(raw, "base64");
  }

  if (key.length !== 32) {
    throw new Error(
      `CREDENTIAL_ENCRYPTION_KEY must decode to 32 bytes (got ${key.length}). ` +
        "Use a 64-char hex string or 32-byte base64 value.",
    );
  }

  cachedKey = key;
  return key;
}

/** Encrypt a UTF-8 plaintext string. Returns the versioned, dotted token. */
export function encryptSecret(plaintext: string): string {
  const key = resolveKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(".");
}

/** Decrypt a token produced by {@link encryptSecret}. Throws on tamper. */
export function decryptSecret(token: string): string {
  const key = resolveKey();
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error("Malformed or unsupported encrypted secret format.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}

/** Test helper: reset the cached key (used after env changes in tests). */
export function __resetKeyCacheForTests(): void {
  cachedKey = null;
}
