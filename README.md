# Kiro Hub 🛰️

Deploy and manage your own [kiro-gateway](https://github.com/Muhammad-Safiullah346/kiro-gateway) in **your own free-tier cloud** — no cloning, no `.env` editing, no hosting bills.

Kiro Hub is a web platform that orchestrates a personal kiro-gateway deployment into **your** Render account. You pick how you want to proxy your Claude Code / Cursor / OpenAI-SDK requests (Kiro IDE, kiro-cli, refresh token, or AWS SSO), and the platform creates, configures, and manages the gateway for you.

> **Independent project.** Not affiliated with AWS, Anthropic, or Kiro. Use in compliance with the underlying APIs' terms of service.

---

## Why

Running kiro-gateway normally means: clone the repo, read `.env.example`, uncomment the right credential lines, install Python, start the server, keep it running. Kiro Hub removes that friction while keeping two hard guarantees:

- **Zero cost to the platform owner.** Each gateway runs in the *user's own* free Render tier — not on our servers. We host only a static Next.js app (Vercel/Cloudflare) and a free Supabase project.
- **We never custody your AWS-unlocking credentials.** Your Kiro/AWS credential is passed straight through to your provider at deploy time and is **never stored** by us. The only secret we persist is your Render API token, **encrypted at rest** (AES-256-GCM), so we can start/stop and update your gateway.

See [SECURITY.md](./SECURITY.md) for the full custody posture.

---

## How it works

```
Sign in (Supabase)
   │
   ▼
Connect your Render account  ──►  we verify + store the Render token (encrypted)
   │
   ▼
Pick a proxy mode  ──►  Kiro IDE token / JSON file / kiro-cli SQLite / AWS SSO cache
   │
   ▼
Enter credentials  ──►  mapped to gateway env vars / Render secret files (pass-through, never stored)
   │
   ▼
Deploy  ──►  platform calls Render API → builds kiro-gateway from the public fork
   │
   ▼
Copy config  ──►  ready-to-paste snippet for Claude Code / Cursor / OpenAI SDK
```

Manage everything from the dashboard: **Start / Stop**, status, free-tier **usage meter**, session-only **keep-alive**, near-cap **failover prompt**, and **delete**.

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 15 (App Router, TypeScript, strict) |
| Auth + DB | Supabase (email auth + Postgres + RLS) |
| Hosting (platform) | Vercel or Cloudflare Pages (free) |
| Cloud target (v1) | Render (free tier), behind a provider-agnostic adapter |
| Crypto | AES-256-GCM for the Render token at rest |

---

## Quick start (local dev)

Prerequisites: Node 20+, a free [Supabase](https://supabase.com) project.

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#   set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
#   set CREDENTIAL_ENCRYPTION_KEY  (openssl rand -hex 32)

# 3. Apply the database schema
#   Run the SQL files in supabase/migrations/ in order, in the Supabase SQL editor
#   (or `supabase db push` if you use the Supabase CLI).

# 4. Run
npm run dev          # http://localhost:3000
```

Verify:

```bash
npm run typecheck    # tsc --noEmit
npm run build        # next build
```

See [SETUP.md](./SETUP.md) for full Supabase + deployment instructions.

---

## Project structure

```
src/
├── app/
│   ├── (auth)/                 login, signup, auth actions
│   ├── dashboard/
│   │   ├── deploy/             deploy wizard + actions
│   │   ├── actions.ts          gateway lifecycle (start/stop/delete/refresh)
│   │   └── page.tsx            gateway list
│   ├── api/health/             liveness endpoint
│   └── auth/signout/           sign-out route
├── components/                 UI (mode picker, credential form, gateway card, …)
├── lib/
│   ├── providers/              ProviderAdapter interface + Render adapter + registry
│   ├── credential-modes.ts     (mode, inputs) -> { envVars, secretFiles } mapping
│   ├── client-config.ts        client snippet generator
│   ├── crypto.ts               AES-256-GCM for the Render token
│   ├── data/gateways.ts        RLS-scoped data access
│   └── env.ts                  zod env schema
supabase/migrations/            0001 auth · 0002 cloud_accounts · 0003 gateways
```

---

## Modes

| Mode | Credential | How it ships to the gateway |
|------|-----------|------------------------------|
| Kiro IDE — refresh token | `REFRESH_TOKEN` | env var (one-click) |
| Kiro IDE — JSON file | `kiro-auth-token.json` | Render secret file → `KIRO_CREDS_FILE` |
| kiro-cli — SQLite | `data.sqlite3` | base64 secret file → `KIRO_CLI_DB_SEED` ⚠️ |
| AWS SSO — cache | SSO cache JSON | Render secret file → `KIRO_CREDS_FILE` |

⚠️ SQLite is binary; Render secret files are text, so it's base64-encoded and decoded on the gateway at startup. If your gateway image lacks base64 seed support, use the JSON or refresh-token mode.

---

## Roadmap

- **v1.0 (current release):**
  - Render adapter, four proxy modes, deploy + manage, session keep-alive, near-cap failover prompt.
  - **Enterprise Kiro IDE (AWS SSO OIDC):** the JSON-file mode accepts an optional `{clientIdHash}.json` device-registration file; the gateway entrypoint places it at `~/.aws/sso/cache/`. (Optional — normal Kiro Desktop login ignores it.)
  - **kiro-cli SQLite:** the gateway entrypoint `base64 -d`s the seed, completing the platform-side encoding.
  - **Read-only creds handling:** the gateway entrypoint copies a read-only secret-file credential to a writable path so in-session token refresh saves don't error.
  - *These require the matching kiro-gateway fork changes (shipped on the fork's `main`).*
  - *Note: an earlier "token write-back" mechanism was built and then **removed** — real-world testing showed Kiro refresh tokens are long-lived and survive cold starts on their own, so it solved a problem that doesn't occur in practice (and Render free-tier env updates don't reach idle spin-ups anyway).*
- **v2 (planned):**
  - **Fly.io / Railway adapters** (the interface is already adapter-ready — one registry line each).
  - **DNS-stable endpoints** so cross-provider failover is invisible to clients (no URL re-paste), moving toward automatic migration.

---

## License

This platform code is licensed under the **MIT License** — see [LICENSE](./LICENSE).
