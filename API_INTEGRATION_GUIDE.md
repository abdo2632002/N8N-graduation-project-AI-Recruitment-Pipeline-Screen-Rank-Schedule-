# SmartHire AI — Server-Side API & Integration Guide

## Architecture Principles
1. **Supabase Auth with Automatic Cookie Refresh:** Managed via `@supabase/ssr` in `src/middleware.ts` and `src/lib/auth/supabase.ts`. Users sign in once with email/password; JWT tokens are never manually copied or exposed to browser localStorage.
2. **Database-Verified Multi-Tenant RBAC:** On every authenticated request, `requireApiSession()` verifies the Supabase user and queries `operational.company_members` joined with `operational.companies` (filtered by `TEST_COMPANY_IDS`). JWT `role=authenticated` is never trusted for authorization.
3. **Read-Only Parameterized PostgreSQL Layer (`src/lib/db/`):** Uses `pg` with strict TLS verification (`rejectUnauthorized: true` + `PG_CA_FILE`). Only `SELECT` / `WITH` queries are permitted in `readQuery()`; every tenant query filters by `company_id = $1::uuid`.
4. **Allowlisted n8n Gateway (`src/lib/n8n/gateway.ts`):** Only the 28 endpoints in `WORKFLOW_ENDPOINTS` can be invoked. `company_id` is always injected server-side from the validated active company (never trusted from client payloads). All responses are scrubbed via `scrubSensitiveData()` before returning to the browser or diagnostics log.

---

## Next.js Server API Endpoints

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/health` | `GET` | Public | Reports environment variable presence and PostgreSQL TLS connectivity without leaking any secret values. |
| `/api/auth/login` | `POST` | Public (rate-limited) | Signs in via Supabase Auth, verifies active `company_members` row, sets `smarthire_company_id` HttpOnly cookie. |
| `/api/auth/logout` | `POST` | Public | Signs out of Supabase Auth and clears active company cookie. |
| `/api/auth/me` | `GET` | Session | Returns authenticated user, permitted companies, active company, and safe feature flags. |
| `/api/auth/switch-company` | `POST` | Session | Verifies membership in requested `company_id` and updates HttpOnly cookie. |
| `/api/public/apply` | `POST` | Public (Portal Key server-side) | Validates multipart fields + CV magic bytes (`%PDF` / `PK`, ≤5MB), confirms posting is published, forwards to WF-02 (`wf-02-candidate-apply`). |
| `/api/public/offer/respond` | `POST` | Public (64-hex Offer Token) | Verifies active sent offer via `sha256(token)`, forwards to WF-09 (`wf-09-respond`). |
| `/api/workflows/[path]` | `POST` | Session + RBAC | Allowlisted server gateway for all 26 staff/admin/internal n8n webhooks (validates Zod schema, record ownership, multipart magic bytes for WF-10, forwards user JWT or server-only internal header). |
| `/api/search` | `GET` | Session | Company-scoped search across requisitions, candidates, and applications. |
| `/api/documents/[id]/download` | `GET` | Session | Verifies tenant ownership + path prefix before streaming private Storage file via optional server-only `SUPABASE_SERVICE_ROLE_KEY`. |
| `/api/reports/export` | `GET` | HR / Admin | Exports company-scoped applications CSV (with spreadsheet formula-injection escaping) for validated UTC date range. |
| `/api/diagnostics/logs` | `GET` / `DELETE` | `company_admin` | Reads or clears sanitized in-memory session gateway logs for the active company. |

---

## Sync vs. Async Execution Semantics
- **Sync routes (`responseMode: responseNode`):** Marked `outcome: "confirmed"` ONLY when HTTP status is 2xx **and** JSON body explicitly contains `ok: true`. A 2xx without `ok: true` is treated as unconfirmed/failed.
- **Async routes (`responseMode: onReceived`):** Marked `outcome: "pending"` on HTTP 2xx with a clear warning banner instructing the user to refresh database records or inspect n8n Executions.

See [WORKFLOW_INTEGRATION.md](./WORKFLOW_INTEGRATION.md) for the complete 28-endpoint payload and DB mapping table.
