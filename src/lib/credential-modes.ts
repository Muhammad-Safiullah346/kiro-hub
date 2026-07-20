import { type GatewayCredentialConfig } from "@/lib/providers/types";

/**
 * The four proxy/credential modes the kiro-gateway supports, mapped to the
 * env vars / secret files a deployed gateway needs.
 *
 * Render mounts "secret files" at /etc/secrets/<name>, so file-based modes set
 * the gateway's *_FILE env var to that mount path.
 *
 * CUSTODY: none of this is persisted by the platform. The values flow through
 * the backend in-memory at deploy time and are set on the user's own provider.
 */

export type CredentialModeId =
  | "ide_refresh_token"
  | "ide_json_file"
  | "cli_sqlite_db"
  | "aws_sso_cache";

export const SECRET_MOUNT_DIR = "/etc/secrets";

export interface CredentialField {
  name: string;
  label: string;
  type: "text" | "password" | "textarea" | "file";
  required: boolean;
  placeholder?: string;
  help?: string;
  /** For file inputs: accepted file extensions, comma-separated. */
  accept?: string;
}

export interface CredentialModeMeta {
  id: CredentialModeId;
  label: string;
  /** One-line summary for the mode picker. */
  summary: string;
  /** Longer description shown once selected. */
  description: string;
  /** Where the user finds this credential on their machine. */
  sourceHint: string;
  /** Mode-specific input fields (PROXY_API_KEY is added globally). */
  fields: CredentialField[];
  /** Non-blocking caveat surfaced in the UI and deploy flow. */
  warning?: string;
}

/** Fields common to every mode. PROXY_API_KEY is invented by the user. */
const PROXY_API_KEY_FIELD: CredentialField = {
  name: "PROXY_API_KEY",
  label: "Proxy API key",
  type: "password",
  required: true,
  placeholder: "make-up-a-strong-secret",
  help: "You invent this — it protects YOUR gateway. Clients send it as their api_key. Not a token from anywhere.",
};

/** Optional advanced fields offered for every mode. */
export const ADVANCED_FIELDS: CredentialField[] = [
  {
    name: "PROFILE_ARN",
    label: "Profile ARN (optional)",
    type: "text",
    required: false,
    placeholder: "arn:aws:codewhisperer:...",
    help: "Usually auto-detected for Kiro IDE; ignored for kiro-cli.",
  },
  {
    name: "KIRO_REGION",
    label: "Kiro region (optional)",
    type: "text",
    required: false,
    placeholder: "us-east-1",
    help: "AWS SSO/auth region for token refresh. Defaults to us-east-1.",
  },
  {
    name: "VPN_PROXY_URL",
    label: "VPN / SOCKS5 proxy URL (optional)",
    type: "text",
    required: false,
    placeholder: "socks5://user:pass@host:1080",
    help: "Route Kiro API traffic through a proxy. Leave blank if unsure.",
  },
];

export const CREDENTIAL_MODES: Record<CredentialModeId, CredentialModeMeta> = {
  ide_refresh_token: {
    id: "ide_refresh_token",
    label: "Kiro IDE — refresh token (personal accounts)",
    summary: "Paste a refresh token. Personal Kiro Desktop accounts only.",
    description:
      "Uses the REFRESH_TOKEN env var alone. Works ONLY for personal Kiro Desktop logins. Enterprise / AWS SSO (IAM Identity Center) accounts need a clientId + clientSecret that a bare token can't carry — use the JSON-file mode with the device-registration file instead.",
    sourceHint:
      "The refreshToken field inside ~/.aws/sso/cache/kiro-auth-token.json. If that file shows provider \"Enterprise\" or authMethod \"IdC\", this mode will NOT work for you — use the JSON-file mode.",
    fields: [
      PROXY_API_KEY_FIELD,
      {
        name: "REFRESH_TOKEN",
        label: "Refresh token",
        type: "password",
        required: true,
        placeholder: "your_kiro_refresh_token",
        help: "The Kiro IDE refresh token (personal accounts only).",
      },
    ],
    warning:
      "Personal Kiro Desktop accounts only. If your account is Enterprise / AWS SSO (IAM Identity Center), this mode fails with a 401 because the gateway can't get the clientId/clientSecret it needs — use the JSON credentials file mode (with the optional device-registration file) instead.",
  },

  ide_json_file: {
    id: "ide_json_file",
    label: "Kiro IDE — JSON credentials file",
    summary: "Upload kiro-auth-token.json. Works for personal AND Enterprise/SSO.",
    description:
      "Uploads your kiro-auth-token.json as a provider secret file (read via KIRO_CREDS_FILE). This is the recommended mode for everyone, and the ONLY mode that works for Enterprise / AWS SSO accounts — add the optional device-registration file below so the gateway gets the clientId/clientSecret it needs.",
    sourceHint:
      "On your machine at ~/.aws/sso/cache/kiro-auth-token.json after logging into Kiro IDE. Enterprise/SSO users: also upload the {clientIdHash}.json file from the same folder (the optional field below).",
    fields: [
      PROXY_API_KEY_FIELD,
      {
        name: "credsFile",
        label: "kiro-auth-token.json",
        type: "file",
        required: true,
        accept: ".json,application/json",
        help: "Your Kiro IDE JSON credentials file. Its contents are sent to YOUR cloud only, never stored by us.",
      },
      {
        name: "deviceRegFile",
        label: "Enterprise device-registration file (optional)",
        type: "file",
        required: false,
        accept: ".json,application/json",
        help: "ONLY for Enterprise Kiro IDE (AWS SSO). The {clientIdHash}.json file from ~/.aws/sso/cache/ holding clientId/clientSecret. Leave blank for normal Kiro Desktop login.",
      },
    ],
  },

  aws_sso_cache: {
    id: "aws_sso_cache",
    label: "AWS SSO — self-contained cache file (advanced)",
    summary: "Advanced: one SSO JSON holding refreshToken + clientId + clientSecret together.",
    description:
      "For a SINGLE, self-contained AWS SSO OIDC cache file that contains refreshToken AND clientId AND clientSecret in the same JSON. Most Kiro users do NOT have this: Kiro IDE splits these across two files (use the JSON-file mode with the device-registration file), and kiro-cli stores them in a SQLite DB (use the SQLite mode).",
    sourceHint:
      "Only if you have one JSON with refreshToken, clientId and clientSecret all together (e.g. a manually merged file). If your ~/.aws/sso/cache/ has a separate {clientIdHash}.json, you have the split layout — use the JSON-file mode instead.",
    fields: [
      PROXY_API_KEY_FIELD,
      {
        name: "credsFile",
        label: "Self-contained SSO JSON",
        type: "file",
        required: true,
        accept: ".json,application/json",
        help: "Must contain refreshToken + clientId + clientSecret in one file. Sent to YOUR cloud only, never stored by us.",
      },
    ],
    warning:
      "Advanced / uncommon. This needs ONE file containing refreshToken, clientId and clientSecret together. Kiro IDE users (personal or Enterprise) should use the JSON credentials file mode; kiro-cli users should use the SQLite mode. A file with only clientId/clientSecret (no refreshToken) will fail to initialize.",
  },

  cli_sqlite_db: {
    id: "cli_sqlite_db",
    label: "kiro-cli — SQLite database",
    summary: "Upload data.sqlite3 (AWS IAM Identity Center users).",
    description:
      "Uploads your kiro-cli SQLite DB. The container copies it at startup (KIRO_CLI_DB_SEED) for an independent token lifecycle.",
    sourceHint:
      "On your machine at ~/.local/share/kiro-cli/data.sqlite3 after logging in with kiro-cli.",
    fields: [
      PROXY_API_KEY_FIELD,
      {
        name: "sqliteFile",
        label: "data.sqlite3",
        type: "file",
        required: true,
        accept: ".sqlite3,.sqlite,.db,application/octet-stream",
        help: "Your kiro-cli SQLite database. Sent to YOUR cloud only, never stored by us.",
      },
    ],
    warning:
      "SQLite is a binary file. Provider secret files are text-based, so it is base64-encoded and decoded on the gateway at startup. This mode requires a gateway image that supports base64 seed decoding; if your deploy fails to read the DB, use the JSON or refresh-token mode instead.",
  },
};

/** Ordered list for rendering the picker (easiest first). */
export const CREDENTIAL_MODE_ORDER: CredentialModeId[] = [
  "ide_json_file",
  "ide_refresh_token",
  "cli_sqlite_db",
  "aws_sso_cache",
];

/** Raw inputs gathered from the form for a given mode. */
export interface CredentialInputs {
  /** Scalar field values (env-var style + PROXY_API_KEY). */
  values: Record<string, string>;
  /** Uploaded file contents keyed by field name (text for JSON, base64 for binary). */
  files?: Record<string, { filename: string; contents: string; base64?: boolean }>;
}

export interface BuildResult {
  config: GatewayCredentialConfig;
  warnings: string[];
}

/**
 * Best-effort extraction of `clientIdHash` from a kiro-auth-token.json body.
 * Pure and total — never throws, even on malformed/non-JSON input (the file
 * comes from a user upload). Returns null when absent or unparseable.
 */
export function extractClientIdHash(credsJson: string): string | null {
  try {
    const data = JSON.parse(credsJson) as Record<string, unknown>;
    const hash = data?.clientIdHash;
    return typeof hash === "string" && hash.trim() ? hash.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Pure mapping: (mode, inputs) -> gateway env vars + secret files.
 * Validates required fields and throws a clear error if any are missing.
 */
export function buildCredentialConfig(
  modeId: CredentialModeId,
  inputs: CredentialInputs,
): BuildResult {
  const mode = CREDENTIAL_MODES[modeId];
  if (!mode) throw new Error(`Unknown credential mode: ${modeId}`);

  const values = inputs.values ?? {};
  const files = inputs.files ?? {};
  const warnings: string[] = [];
  const missing: string[] = [];

  // Validate required fields.
  for (const field of mode.fields) {
    if (!field.required) continue;
    if (field.type === "file") {
      if (!files[field.name]?.contents) missing.push(field.label);
    } else if (!values[field.name]?.trim()) {
      missing.push(field.label);
    }
  }
  if (missing.length) {
    throw new Error(`Missing required field(s): ${missing.join(", ")}`);
  }

  const envVars: Record<string, string> = {};
  const secretFiles: NonNullable<GatewayCredentialConfig["secretFiles"]> = [];

  // PROXY_API_KEY (required everywhere).
  envVars.PROXY_API_KEY = values.PROXY_API_KEY.trim();

  // Optional advanced env vars — include only when non-empty.
  for (const adv of ADVANCED_FIELDS) {
    const v = values[adv.name]?.trim();
    if (v) envVars[adv.name] = v;
  }

  switch (modeId) {
    case "ide_refresh_token": {
      envVars.REFRESH_TOKEN = values.REFRESH_TOKEN.trim();
      break;
    }
    case "ide_json_file": {
      const file = files.credsFile!;
      const path = `${SECRET_MOUNT_DIR}/kiro-auth-token.json`;
      secretFiles.push({ path, contents: file.contents });
      envVars.KIRO_CREDS_FILE = path;

      // Optional Enterprise SSO device-registration file. The gateway locates
      // it by name at ~/.aws/sso/cache/{clientIdHash}.json, so we must name the
      // secret file with the SAME clientIdHash read from the main creds JSON.
      // A gateway-fork entrypoint copies KIRO_DEVICE_REG_SEED into that dir.
      const deviceFile = files.deviceRegFile;
      if (deviceFile?.contents) {
        const clientIdHash = extractClientIdHash(file.contents);
        if (!clientIdHash) {
          warnings.push(
            "A device-registration file was provided, but no clientIdHash was found in kiro-auth-token.json. " +
              "This file is only used by Enterprise Kiro IDE (AWS SSO); it was ignored. " +
              "For normal Kiro Desktop login you don't need it.",
          );
        } else {
          // Render secret-file NAMES must obey env-key rules (no leading
          // digit), but a clientIdHash is hex and often starts with a digit.
          // So we give Render a SAFE fixed name and pass the real target
          // filename ({clientIdHash}.json) as an env-var VALUE (no charset
          // rules). The gateway entrypoint places the file under that name.
          const devPath = `${SECRET_MOUNT_DIR}/kiro-device-reg.json`;
          secretFiles.push({ path: devPath, contents: deviceFile.contents });
          envVars.KIRO_DEVICE_REG_SEED = devPath;
          envVars.KIRO_DEVICE_REG_NAME = `${clientIdHash}.json`;
        }
      }
      break;
    }
    case "aws_sso_cache": {
      const file = files.credsFile!;
      const path = `${SECRET_MOUNT_DIR}/aws-sso-cache.json`;
      secretFiles.push({ path, contents: file.contents });
      envVars.KIRO_CREDS_FILE = path;
      break;
    }
    case "cli_sqlite_db": {
      const file = files.sqliteFile!;
      // Binary DB: stored base64 in a text secret file; the gateway entrypoint
      // copies it as a seed. Surfaced as a warning (see mode.warning).
      const path = `${SECRET_MOUNT_DIR}/kiro-cli-data.sqlite3.b64`;
      secretFiles.push({ path, contents: file.contents });
      envVars.KIRO_CLI_DB_SEED = path;
      if (mode.warning) warnings.push(mode.warning);
      break;
    }
  }

  return { config: { envVars, secretFiles }, warnings };
}
