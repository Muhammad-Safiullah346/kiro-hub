# Security & Credential Custody

Kiro Hub deals with two very different classes of secret. The whole architecture is built around keeping them separated and minimizing what the platform ever holds.

---

## TL;DR

| Secret | Sensitivity | How Kiro Hub handles it |
|--------|-------------|--------------------------|
| **Kiro / AWS credential** (refresh token, JSON file, SQLite DB, SSO cache) | **High** — can unlock the user's AWS / Kiro access | **Pass-through, never stored.** Flows through the backend in-memory at deploy time to be set on the user's own Render service, then discarded. Never written to our database or logs. |
| **Render API token** | **Medium** — Render-scoped, revocable; can read/manage that account's services | **Stored, encrypted at rest** (AES-256-GCM). Required to start/stop and update gateways on the user's behalf. |
| **PROXY_API_KEY** | User-invented; protects their gateway | Passed through to the gateway as an env var; not stored. Shown back only to the user who set it. |

---

## Why "managed" mode means in-memory pass-through

Kiro Hub is built as a **managed** experience: Start/Stop, status, and keep-alive driven from the dashboard. To create a service on the user's behalf, the backend calls the Render API and sets the Kiro/AWS credential as a service env var or secret file.

That means the Kiro credential **transits the backend in-memory** for the duration of one deploy request. It is:

- ✅ Never persisted to the database
- ✅ Never written to application logs
- ✅ Discarded once the Render API call returns

This is the deliberate, accepted trade-off for managed lifecycle. A pure zero-custody alternative (user pastes the secret directly into Render's dashboard) was considered and could be offered in the future; it trades one extra manual step for the backend never touching the secret at all.

---

## Encryption of the Render token

- Algorithm: **AES-256-GCM** (authenticated encryption).
- Key: `CREDENTIAL_ENCRYPTION_KEY`, a 32-byte value (hex or base64). Generate with `openssl rand -hex 32`.
- Stored format: `v1.<iv>.<authTag>.<ciphertext>`, all base64. A fresh random IV per encryption.
- Tampering with any segment fails decryption (GCM auth tag), so a modified ciphertext is rejected rather than silently mis-decrypted.
- The key lives only in the platform's environment, never in the database. **If the key leaks, rotate it and require users to reconnect their Render account.**

See `src/lib/crypto.ts`.

---

## Row-Level Security

Every user-owned table (`profiles`, `cloud_accounts`, `gateways`) has RLS enabled with owner-only policies (`auth.uid() = user_id`). A user can never read or mutate another user's cloud accounts or gateways, even via a crafted query, because Supabase enforces the policy at the database layer.

See `supabase/migrations/`.

---

## Network exposure of deployed gateways

Each deployed kiro-gateway is protected **only** by the `PROXY_API_KEY` the user sets, and Render serves it on a public `*.onrender.com` URL. Implications the platform surfaces to users:

- Choose a **strong** `PROXY_API_KEY` — it is the sole access control on the gateway.
- The gateway is reachable by anyone who has the URL **and** the key. Treat the key like a password.
- Free-tier idle sleep means the gateway is usually not running when unused, reducing exposure window.

---

## What we deliberately do **not** do

- ❌ Store Kiro/AWS credentials.
- ❌ Proxy user traffic through our own infrastructure (gateways run in the user's cloud; traffic goes client → user's gateway directly).
- ❌ Keep gateways awake 24/7 (that would burn the free tier and is unnecessary).
- ❌ Log secret values.

---

## Reporting

This is a personal/independent project. If you find a security issue, open an issue describing the problem **without** including any real credentials or tokens.
