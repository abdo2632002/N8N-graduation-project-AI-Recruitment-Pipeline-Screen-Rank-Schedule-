# SmartHire AI — Verification & Live Integration Test Results

**Version:** `0.1.0-staging`  
**Last Verified:** `2026-12-07`  
**Active Staging Tenant Tested:** NovaTech Egypt (`78ccc173-460a-4014-b0aa-212ce9de2de7`)

---

## 1. Automated & Build Verification

| Check | Command / Target | Result | Evidence |
|---|---|---|---|
| TypeScript Strict Typecheck | `npm.cmd run typecheck` | **PASSED** | 0 errors |
| ESLint | `npm.cmd run lint` | **PASSED** | `✔ No ESLint warnings or errors` |
| Automated Unit & Negative Tests | `npm.cmd test` | **PASSED (27/27)** | `validators.test.ts` (12), `permissions-and-security.test.ts` (7), `gateway.test.ts` (8) |
| Production Build | `npm.cmd run build` | **PASSED** | 37 routes + middleware compiled cleanly in 3.0s–5.0s |
| Clean ZIP Extraction (Path with Spaces) | `SmartHire_AI_Local_Setup.zip` -> `npm.cmd ci` + `lint` + `typecheck` + `test` + `build` | **PASSED** | 106 sanitized files, 0 secrets/certs leaked, 469 packages installed, 27/27 tests passed, build succeeded |

---

## 2. Live Connectivity & Browser Verification (With Migrated `.env.local` + `prod-ca-2021.crt`)

| Component | Result | Verified Evidence |
|---|---|---|
| PostgreSQL Pooler TLS + CA (`prod-ca-2021.crt`) | **PASSED** | Connected as `n8n_worker` with `rejectUnauthorized: true`. Verified NovaTech Egypt (3 active members, 4 departments, 5 requisitions, 4 published postings, 1 candidate, 1 application, 1 resume, 8 failed notifications). |
| Supabase Auth Endpoint | **PASSED** | `GET /auth/v1/settings` returned `HTTP 200`. |
| System Health UI (`/health`) | **PASSED** | Browser verified `PostgreSQL Read Connection (TLS + CA): Present`, Supabase/DB/n8n/Company IDs `Present`, `N8N_PORTAL_*` & `N8N_INTERNAL_*` honestly shown `Missing`, 0 secrets leaked. |
| Login UI (`/login`) + Auth Guard | **PASSED** | Browser verified `/dashboard` redirects to `/login`, quick-fill buttons work, input icon padding fixed (`globals.css` `@layer components`), zero console errors. |
| Live Career Portal (`/careers` & `/careers/[postingId]`) | **PASSED (after RSC fix)** | Initial live browser test caught `formatDate()` called from `"use client"` inside Server Component (`HTTP 500`). Fixed by moving formatters to server-safe `src/lib/format.ts` + adding `pg` date string parsers; re-verified live in browser: all **4 live NovaTech Egypt postings** and CV application form load with `HTTP 200` and `0` console errors. |
| Live NovaTech SQL Views & Functions (11 checks) | **PASSED (11/11)** | Verified live against NovaTech Egypt: `reporting.vw_company_overview`, `vw_job_overview`, `vw_candidate_360`, `vw_application_details`, `fn_report_kpis` (90d), `analytics.fact_applications`, `fn_requisition_closure_check`, `fn_ready_to_hire_check`, `fn_aggregate_feedback`, `requisition_approvals`, `application_stage_history`. |
| Live Local API Security Guards (`http://127.0.0.1:3005`) | **PASSED (4/4)** | `GET /api/health` -> `200` (`ok:true`, `database.connected:true`); unauth `POST /api/workflows/wf-14-report` -> `401 UNAUTHORIZED`; non-allowlisted `POST /api/workflows/hacked-route` -> `404 UNKNOWN_WORKFLOW`; non-existent offer token `POST /api/public/offer/respond` -> `404 NOT_FOUND`. |
| All 28 Live n8n Webhooks Probe | **ALL 28 PUBLISHED & ACTIVE** | Probed `https://dinner-coexist-devourer.ngrok-free.dev/webhook/*` with empty `{}` (zero side effects): 0 `404`s! All 15 JWT/Token routes returned `422 INVALID_INPUT`; all 13 Portal/Internal routes returned `403 Authorization data is wrong!`. |

---

## 3. All 16 n8n Workflows — Live Readiness & Test Status (NovaTech Egypt Only)

| Workflow | Webhook Endpoint(s) | Live Registration Probe | End-to-End Execution Status | Blocker / Notes |
|---|---|---|---|---|
| **WF-01** | `wf-01-create-requisition`, `wf-01-decide-requisition` | **LIVE (HTTP 422 on `{}`)** | Ready for interactive UI test | Sign in at `/login` with real `admin@example.test` / `hr@example.test` password (5 requisitions & 4 published postings already confirmed in live DB). |
| **WF-02** | `wf-02-candidate-apply` | **LIVE (HTTP 403 Auth enforced)** | **BLOCKED (Missing Portal Key)** | Add `N8N_PORTAL_HEADER_NAME` + `N8N_PORTAL_KEY` to `frontend/.env.local`. |
| **WF-03** | `wf-03-screen-cv` | **LIVE (HTTP 403 Auth enforced)** | **BLOCKED (Internal Key + Placeholder Bug)** | Needs `N8N_INTERNAL_KEY` + fix `"__SMARTHIRE_ANTHROPIC_MODEL__"` placeholder in live n8n `WF-03` (confirmed in live DB on Mariam Hassan's app). |
| **WF-04** | `wf-04-prepare` (403), `wf-04-list` (422), `wf-04-decide` (422) | **LIVE (3/3)** | `list`/`decide` ready after login; `prepare` needs Internal Key | Mariam Hassan (`under_review`) is ready in live DB for shortlist testing! |
| **WF-05** | `wf-05-propose` (403), `wf-05-manage` (422) | **LIVE (2/2)** | `manage` ready after login; `propose` needs Internal Key + Calendar redirect check | Verify staging calendar redirection before enabling `ENABLE_INTERNAL_TESTS=true`. |
| **WF-06** | `wf-06-request` (403), `wf-06-submit` (422) | **LIVE (2/2)** | `submit` ready after login; `request` needs Internal Key | Matches exact `/interviews/[id]/feedback` URL. |
| **WF-07** | `wf-07-prepare` (403), `wf-07-decide` (422) | **LIVE (2/2)** | `decide` ready after login; `prepare` needs Internal Key | Check `__SMARTHIRE_ANTHROPIC_MODEL__` in live n8n `WF-07`. |
| **WF-08** | `wf-08-draft` (403), `wf-08-create` (422), `wf-08-decide` (422) | **LIVE (3/3)** | `create`/`decide` ready after login; `draft` needs Internal Key | Enforces budget cap (`<= budget`), matching currency (`EGP`), non-self admin approval. |
| **WF-09** | `wf-09-deliver` (403), `wf-09-respond` (422) | **LIVE (2/2)** | `respond` ready on `/offer/[token]`; `deliver` needs Internal Key + SMTP/Gotenberg check | UI detects `offer.delivery_failed` honestly. |
| **WF-10** | `wf-10-start` (403), `wf-10-upload` (422), `wf-10-review` (422) | **LIVE (3/3)** | `upload`/`review` ready after login; `start` needs Internal Key | Magic-byte validation verified in unit tests. |
| **WF-11** | `wf-11-check` (403), `wf-11-confirm` (422) | **LIVE (2/2)** | `confirm` ready after login; `check` needs Internal Key | Requires accepted offer, passed check, `identity` & `education` docs. |
| **WF-12** | `wf-12-evaluate` (403), `wf-12-close` (422) | **LIVE (2/2)** | `close` ready after login; `evaluate` needs Internal Key | `force: true` enforced admin-only. |
| **WF-13** | `wf-13-notify` (403) | **LIVE (HTTP 403 Auth enforced)** | **BLOCKED (Internal Key + SMTP Failures)** | Live DB shows `8 failed / 0 sent` for NovaTech — inspect n8n SMTP credentials/placeholders before enabling. |
| **WF-14** | `wf-14-report` (422) | **LIVE (HTTP 422 on `{}`)** | Ready immediately after login | Sign in as `admin@example.test` or `hr@example.test` and click **Run Live Report** on `/reports`. |
| **WF-SVC-01** | `svc-01-transition` (403) | **LIVE (HTTP 403 Auth enforced)** | Needs Internal Key + `ENABLE_INTERNAL_TESTS=true` | Admin Diagnostics only (`/diagnostics`). |
| **WF-SYS-01** | *(No HTTP webhook — Error Trigger)* | N/A | Verify attached as Error Workflow in n8n UI | Displayed read-only in `/diagnostics`. |
