/**
 * Generates ready-to-paste client configuration snippets for a deployed
 * gateway. Pure functions — no I/O — so they are fully unit-testable.
 *
 * The gateway exposes:
 *   - OpenAI-compatible:   <url>/v1   (chat/completions, models)
 *   - Anthropic-native:    <url>/v1/messages
 * and authenticates clients with the user's PROXY_API_KEY.
 */

export interface ClientConfigInput {
  /** Base gateway URL, e.g. https://my-gw.onrender.com (no trailing slash). */
  url: string;
  /** The PROXY_API_KEY the user set (clients send it as their api key). */
  proxyApiKey: string;
}

export interface ClientSnippet {
  id: string;
  title: string;
  /** Short description of where this goes. */
  description: string;
  /** Language hint for syntax highlighting. */
  language: "bash" | "json" | "python";
  code: string;
}

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

/** Mask a secret for display, preserving a short suffix for recognizability. */
export function maskSecret(secret: string): string {
  if (secret.length <= 4) return "•".repeat(secret.length);
  return "•".repeat(Math.max(4, secret.length - 4)) + secret.slice(-4);
}

/**
 * Build all client snippets for a gateway. `revealKey` controls whether the
 * real key or a masked placeholder appears (UI defaults to masked).
 */
export function buildClientSnippets(
  input: ClientConfigInput,
  revealKey = false,
): ClientSnippet[] {
  const base = normalizeUrl(input.url);
  const key = revealKey ? input.proxyApiKey : "YOUR_PROXY_API_KEY";

  return [
    {
      id: "claude-code",
      title: "Claude Code",
      description:
        "Set these environment variables before launching Claude Code (Anthropic-native endpoint).",
      language: "bash",
      code: [
        `export ANTHROPIC_BASE_URL="${base}"`,
        `export ANTHROPIC_API_KEY="${key}"`,
        `claude`,
      ].join("\n"),
    },
    {
      id: "cursor",
      title: "Cursor / OpenAI-compatible",
      description:
        "In Cursor settings → Models → Override OpenAI Base URL, use these values.",
      language: "bash",
      code: [
        `Base URL:  ${base}/v1`,
        `API Key:   ${key}`,
      ].join("\n"),
    },
    {
      id: "openai-sdk",
      title: "OpenAI Python SDK",
      description: "Point the OpenAI client at your gateway.",
      language: "python",
      code: [
        `from openai import OpenAI`,
        ``,
        `client = OpenAI(`,
        `    base_url="${base}/v1",`,
        `    api_key="${key}",`,
        `)`,
      ].join("\n"),
    },
    {
      id: "curl",
      title: "Quick test (curl)",
      description: "Verify the gateway responds.",
      language: "bash",
      code: [
        `curl ${base}/v1/models \\`,
        `  -H "Authorization: Bearer ${key}"`,
      ].join("\n"),
    },
  ];
}
