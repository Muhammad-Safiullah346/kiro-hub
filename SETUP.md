# Setup & Deployment Guide

This walks through running Kiro Hub locally and deploying it for free. It also includes the **real-credentials checklist** for verifying an end-to-end deploy against live Render — the part that can't be tested without real secrets.

---

## 1. Supabase project (free)

1. Create a project at [supabase.com](https://supabase.com).
2. **Settings → API**: copy the Project URL and the `anon` public key.
3. **SQL Editor**: run each file in `supabase/migrations/` in order:
   - `0001_auth_foundation.sql` — profiles + auto-create-on-signup + RLS
   - `0002_cloud_accounts.sql` — encrypted Render token store + RLS
   - `0003_gateways.sql` — gateway records + RLS
4. **Authentication → Providers → Email**: ensure email auth is enabled. For frictionless testing you may disable "Confirm email" (re-enable for production).

---

## 2. Local environment

```bash
cp .env.example .env
```

Fill in:

```bash
NEXT_PUBLIC_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-public-key"

# 32-byte key for encrypting the Render token at rest
CREDENTIAL_ENCRYPTION_KEY="$(openssl rand -hex 32)"
```

`GATEWAY_REPO_URL` / `GATEWAY_REPO_BRANCH` default to the public kiro-gateway fork; override only if you maintain a different fork.

```bash
npm install
npm run dev          # http://localhost:3000
```

---

## 3. Verify the build

```bash
npm run typecheck
npm run build
```

Both must pass.

---

## 4. Deploy the platform (free)

### Vercel
1. Push this repo to GitHub.
2. Import it at [vercel.com](https://vercel.com).
3. Add the same env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `CREDENTIAL_ENCRYPTION_KEY`) in the Vercel project settings.
4. Deploy. Supabase auth cookies work out of the box with the included middleware.

### Cloudflare Pages
Same idea — connect the repo, set env vars, use the Next.js preset.

> **Important:** `CREDENTIAL_ENCRYPTION_KEY` must be **identical** across all instances and stable over time. Changing it makes previously stored Render tokens undecryptable (users would need to reconnect).

---

## 5. Real-credentials E2E checklist (manual)

The automated suite mocks the Render API. To validate a true end-to-end deploy, you need a real Render account. Walk through this once:

- [ ] **Connect cloud:** create a Render API key (Render → Account Settings → API Keys), paste it in the dashboard, confirm it verifies and shows your account label.
- [ ] **Refresh-token mode:** deploy with a real `REFRESH_TOKEN`; confirm a service `srv-...` is created and a row appears in the dashboard.
- [ ] **Build completes:** in the Render dashboard, confirm the Docker build from the fork succeeds and the service goes live.
- [ ] **Health:** `curl https://<your-service>.onrender.com/health` returns ok (after ~30–60s cold start).
- [ ] **Client config:** paste the Claude Code snippet (with the real key revealed) and confirm a request succeeds.
- [ ] **JSON-file mode:** deploy with a `kiro-auth-token.json`; confirm the secret file mounts at `/etc/secrets/` and the gateway reads `KIRO_CREDS_FILE`.
- [ ] **SQLite mode:** deploy with a `data.sqlite3`; confirm the base64 seed decodes (or note the documented limitation).
- [ ] **Lifecycle:** Stop → service suspends; Start → service resumes; Refresh → status syncs.
- [ ] **Usage meter:** after some usage, confirm the meter reflects instance hours (or shows "unknown" if Render's usage endpoint is unavailable for your plan).
- [ ] **Delete:** delete a gateway; confirm the Render service is removed and the row disappears.

---

## Troubleshooting

| Symptom | Likely cause |
|---------|--------------|
| "Invalid public environment variables" on boot | Missing `NEXT_PUBLIC_SUPABASE_*` |
| "CREDENTIAL_ENCRYPTION_KEY is not set" when connecting Render | Missing/!=32-byte key |
| Render token "rejected by the provider" | Wrong/expired API key, or no owner on the account |
| Gateway URL blank after deploy | Build still running — hit **Refresh** on the card |
| First request hangs ~30–60s | Free-tier cold start (expected); use keep-alive during a session |
| Deploy works but gateway 403s upstream | Credential mode/value issue — re-check the Kiro credential |
| Worked once, then `401 Unauthorized` on `.../refreshToken` | Almost always a credential mismatch, not token rotation. Common causes: an Enterprise/AWS-SSO account deployed in refresh-token mode (use the JSON-file + device-registration mode instead), or the same Kiro account being refreshed concurrently by a local Kiro IDE session (use a dedicated account for the gateway, or quit the IDE). Kiro refresh tokens are long-lived and survive cold starts on their own, so re-deploying with a freshly-extracted credential resolves it. |
