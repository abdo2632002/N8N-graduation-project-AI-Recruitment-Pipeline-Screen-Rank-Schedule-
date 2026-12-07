# SmartHire AI — Detailed Error & Blocker Tracker (Staging Handover)

**Version:** `0.2.0-staging` · **Last Updated:** `2026-12-07` · **Active Staging Scope:** `NovaTech Egypt (78ccc173-460a-4014-b0aa-212ce9de2de7)`

All secret values, tokens, passwords, and masked credential suffixes are strictly redacted (`<REDACTED>`).

---

## Summary Table

| Error ID | Workflow / Component & Node | Exact Error Message (Redacted) | Fix Applied? | Fix Tested? | Current Status |
|---|---|---|---|---|---|
| **ERR-001** | Frontend Next.js RSC (`/careers`, `/careers/[postingId]`) | `Error: Attempted to call formatDate() from the server but formatDate is on the client` (`HTTP 500`, Digest `2714153305`) | Yes | **Yes (Verified)** | **RESOLVED** |
| **ERR-002** | Frontend CSS (`/login`, `src/app/globals.css`) | Visual bug: input mail/lock icons overlapped typed text (`px-3` overrode `ps-9`) | Yes | **Yes (Verified)** | **RESOLVED** |
| **ERR-003** | Frontend Build & Packaging (`layout.tsx`, `scripts/package-local.mjs`) | Offline `next/font/google` fetch failure; PowerShell `Compress-Archive` `Write-Progress` console stream error | Yes | **Yes (Verified)** | **RESOLVED** |
| **ERR-004** | `WF-02 / A Webhook`, `WF-03 / A Webhook`, `WF-13 / A Webhook` & `frontend/.env.local` | Upstream n8n: `HTTP 403 Authorization data is wrong!` → Frontend Gateway `/api/public/apply`: `{"ok":false,"error":"FORBIDDEN","message":"Your role or company membership is not permitted to perform this action.","httpStatus":403}` | Header names fixed; real key pending | **Tested & Reproduced** | **OPEN — CRITICAL BLOCKER** |
| **ERR-005** | `WF-13 / Send Email` (Exec `#516`), `WF-SYS-01 / Email Admin` (Exec `#403`), & `WF-02..WF-14` HTTP/Email nodes | `Error: No recipients defined` + unresolved `__SMARTHIRE_N8N_WEBHOOK_BASE__`, `__SMARTHIRE_MAIL_FROM__`, `__SMARTHIRE_TEST_MAILBOX__`, `__SMARTHIRE_ADMIN_EMAIL__` | Yes (all 16 live workflows) | **Yes on WF-13 (`status='sent'` + 5 Gmail emails)** | **RESOLVED ON WF-13 (Other WFs Configured, Untested Live)** |
| **ERR-006** | `WF-03` (`Prepare AI Input`, `Claude Extract & Match`, `Score & Validate`) & `WF-07` (`A Prepare AI Input`, `A Claude Decision Support`, `A Parse Suggestion`) | DB `applications.ai_match_details`: `{"model":"__SMARTHIRE_ANTHROPIC_MODEL__","failure_reason":"ai_output_invalid","band":"manual_review"}` | Yes (`claude-sonnet-4-5` + FreeLLMAPI `:3001/v1/messages` + dual parser) | Model list verified (54 models); **Live AI inference NOT YET TESTED** | **CONFIGURED — PENDING LIVE TEST** |
| **ERR-007** | `WF-03` (`Get Requisition` → missing `Call WF-04` node in live version `09869bf8`) | No runtime crash, but `Get Requisition` output is unconnected (`20` nodes instead of `21`), so `WF-03` will not auto-trigger `/webhook/wf-04-prepare` | Repaired 21-node JSON generated in `workflows_latest/fixes/` | Not yet imported into live n8n | **OPEN — READY 10s IMPORT FIX** |
| **ERR-008** | `WF-05` (`Build Slots & FreeBusy Request`, `Create Calendar Event`, `B Delete Event`, `B Update Event`, `Rollback Calendar Event`) | Unresolved `"__SMARTHIRE_INTERVIEW_CALENDAR_ID__"` and `"__SMARTHIRE_TEST_MAILBOX__"` | Yes (`"primary"` + `smart.hire.ai.test@gmail.com`) | **Not yet tested live** | **CONFIGURED — PENDING LIVE CALENDAR TEST** |
| **ERR-009** | `WF-03 / Convert DOCX to PDF` & `WF-09 / A Gotenberg PDF` | Unresolved `"__SMARTHIRE_GOTENBERG_URL__"` (now `http://gotenberg:3000`); Gotenberg container reachability unverified | Placeholder replaced | **Not yet tested live** | **UNVERIFIED EXTERNAL SERVICE** |
| **ERR-010** | Browser Sessions (`n8n` SPA `/rest/*` & Integrated Webview vs Chrome) | `GET /rest/workflows -> HTTP 401 Unauthorized` (invalidates n8n session without `browser-id`); `/dashboard -> 307 /login` in isolated webview | Operational fix applied | **Verified** | **DOCUMENTED OPERATIONAL RULE** |
| **ERR-011** | `WF-01`..`WF-14` & `WF-SVC-01` Workflow Settings (`WF-SYS-01`) | `settings.errorWorkflow` was unset across all 15 workflows | Linked `BeQNft77lg4s782u` on all 15 + fixed admin email | **Not yet triggered post-fix** | **CONFIGURED — UNTESTED POST-FIX** |
| **ERR-012** | `WF-13 / Render Template` & `automation.fn_mark_notification` | Non-`https://` links omitted from HTML email button; `fn_mark_notification` discards `err` string | By design in V3.2 SQL/WF | **Verified** | **KNOWN DESIGN CONSTRAINT** |
| **ERR-013** | `/api/documents/[id]/download` & `automation.audit_logs` | `HTTP 503 STORAGE_READ_NOT_CONFIGURED`; PostgreSQL `42501: permission denied for table audit_logs` | Graceful fallback implemented | **Verified** | **OPTIONAL / HANDLED** |
| **ERR-014** | Local Port `3000` & `ENABLE_INTERNAL_TESTS` Gate | `EADDRINUSE 127.0.0.1:3000`; `HTTP 403 INTERNAL_TESTS_DISABLED` when calling internal routes from UI with flag `false` | Running on `:3005`; flag documented | **Verified** | **WORKAROUND ACTIVE** |

---

## Detailed Error Records

### ERR-004 — HTTP 403 Caused by Masked n8n Credential Placeholder (`__n8n_BLANK_VALUE_...`)
- **Workflow & Node:** `WF-02 / A Webhook` (`/webhook/wf-02-candidate-apply`), `WF-03 / A Webhook` (`/webhook/wf-03-screen-cv`), `WF-13 / A Webhook` (`/webhook/wf-13-notify`), and Next.js Gateway `src/lib/n8n/gateway.ts`.
- **Exact Error Message (Redacted):**
  - Direct n8n webhook response: `HTTP 403` — `Authorization data is wrong!`
  - Frontend `/api/public/apply` response: `HTTP 403` — `{"ok":false,"error":"FORBIDDEN","message":"Your role or company membership is not permitted to perform this action.","httpStatus":403}`
- **Root Cause:**
  1. In n8n, both `WF-02` (Portal) and all 12 internal workflow webhooks share a single `httpHeaderAuth` credential: **`SmartHire Internal Auth`** (ID: `HcjtRnmNFIDqSUbX`, Header Name: `X-SmartHire-Internal-Key`).
  2. When viewing an existing credential inside the n8n UI / DOM, n8n never sends the real secret to the browser — instead it populates the input with a 54-character dummy mask beginning with `__n8n_BLANK_VALUE_<REDACTED>`.
  3. That masked placeholder string was copied into `frontend/.env.local` for `N8N_PORTAL_KEY` and `N8N_INTERNAL_KEY`. Consequently, n8n rejected the header value with `403 Authorization data is wrong!`.
  4. Additionally, `gateway.ts` mapped upstream `HTTP 403` to the generic `FORBIDDEN` message (`Your role or company membership is not permitted...`), which looks confusing on a public candidate form (`/careers/[postingId]`).
- **Applied Fix:**
  - Updated `N8N_PORTAL_HEADER_NAME=X-SmartHire-Internal-Key` and `N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key` in `frontend/.env.local` and `frontend/.env.example`.
  - Did **not** rotate the credential in n8n (per owner instruction).
- **Tested?** Reproduced and confirmed root cause via safe boolean prefix check (`startsWith("__n8n_BLANK_VALUE_") === true`) without printing the value.
- **Remaining Action & Recommended Repair Procedure:**
  1. If you have the original plaintext value entered when creating `SmartHire Internal Auth` in n8n, paste it into both `N8N_PORTAL_KEY=` and `N8N_INTERNAL_KEY=` in `frontend/.env.local`.
  2. If the original plaintext value is lost: open n8n → **Credentials** → **`SmartHire Internal Auth`** (`HcjtRnmNFIDqSUbX`) → generate a strong new random secret (e.g. 32+ hex chars) → paste it into the `Value` field in n8n and click **Save** (all 13 workflows referencing `HcjtRnmNFIDqSUbX` automatically pick it up immediately without editing any workflow!) → paste the **exact same plaintext value** into `N8N_PORTAL_KEY` and `N8N_INTERNAL_KEY` in `frontend/.env.local` → restart the Next.js server. See `CREDENTIAL_SETUP_AR.md` for step-by-step instructions.

---

### ERR-005 — Unresolved `__SMARTHIRE_*__` Placeholders & `WF-13` Historical Failed Notifications
- **Workflow & Node:** `WF-13 / Send Email` (Execution `#516`), `WF-SYS-01 / Email Admin` (Execution `#403`), and inter-workflow HTTP/Email nodes across `WF-02` through `WF-14`.
- **Exact Error Message:** `No recipients defined` (SMTP node failure) and invalid URLs starting with `__SMARTHIRE_N8N_WEBHOOK_BASE__`.
- **Root Cause:** Workflows were imported into n8n with V3.2 template placeholders (`__SMARTHIRE_MAIL_FROM__`, `__SMARTHIRE_TEST_MAILBOX__`, `__SMARTHIRE_ADMIN_EMAIL__`, `__SMARTHIRE_N8N_WEBHOOK_BASE__`, `__SMARTHIRE_APP_URL__`, `__SMARTHIRE_GOTENBERG_URL__`), and n8n Variables were unavailable on the community/free tier. Prior to fixing `WF-13`, 8 NovaTech notifications (`requisition.approved`, `approval.requested`, `candidate.registered`) were marked `status = 'failed'` in `automation.notification_delivery`.
- **Applied Fix:** Replaced all placeholders across all 16 live workflows and republished:
  - `__SMARTHIRE_N8N_WEBHOOK_BASE__` → `https://dinner-coexist-devourer.ngrok-free.dev/webhook`
  - `__SMARTHIRE_MAIL_FROM__`, `__SMARTHIRE_TEST_MAILBOX__`, `__SMARTHIRE_ADMIN_EMAIL__` → `smart.hire.ai.test@gmail.com`
  - `__SMARTHIRE_APP_URL__` → `http://127.0.0.1:3005`
  - `__SMARTHIRE_GOTENBERG_URL__` → `http://gotenberg:3000`
- **Tested?** **YES for `WF-13`:** PostgreSQL `automation.notification_delivery` recorded `id = 04e5e4b0-c99a-4518-ae73-71c7d269e777` (`approval.reminder:1a5e9548-7f95-4bef-b950-152c1fdfa3aa:2026-12-07:340925ba-6896-4ecb-8fd2-2fd75ccfe5cf`) with **`status = 'sent'`** at `2026-12-07T01:01:00.581Z` (03:01 Cairo time), and the owner manually verified 5 Arabic reminder emails arrived in `smart.hire.ai.test@gmail.com`.
- **Remaining Action Required:** None for `WF-13` cron/SMTP. Note that the 8 older `failed` rows have fixed `dedupe_key`s from Dec 5–6 and will not auto-resend; new lifecycle actions will generate fresh `dedupe_key`s and send normally. Also remember to update `https://dinner-coexist-devourer.ngrok-free.dev` if your ngrok tunnel URL changes on restart.

---

### ERR-006 — `WF-03` & `WF-07` FreeLLMAPI Integration & `claude-sonnet-4-5` Model Selection
- **Workflow & Node:**
  - `WF-03` (`V2JyLP4DJRwuIS5Q`): `Prepare AI Input`, `Claude Extract & Match`, `Score & Validate`
  - `WF-07` (`9cMBw3cFN86yXOTE`): `A Prepare AI Input`, `A Claude Decision Support`, `A Parse Suggestion`
- **Exact Error Message:** PostgreSQL `operational.applications.ai_match_details` on `Mariam Hassan` (`e8da408a-04e0-4160-8721-2a85f5cea6cc`): `{"band":"manual_review","model":"__SMARTHIRE_ANTHROPIC_MODEL__","failure_reason":"ai_output_invalid"}`.
- **Root Cause:** `MODEL` was still `"__SMARTHIRE_ANTHROPIC_MODEL__"`, and HTTP nodes targeted `https://api.anthropic.com/v1/messages` instead of the local FreeLLMAPI router (`http://host.docker.internal:3001`).
- **Applied Fix:**
  1. Probed `http://127.0.0.1:3001` and confirmed native Anthropic `/v1/messages`, `/v1/models`, and OpenAI `/v1/chat/completions` support.
  2. Enumerated all **54 live models** via n8n's `SmartHire FreeLLM AI` credential (`VxFY1x4af6Eophlx`) without exposing the API key.
  3. Selected **`claude-sonnet-4-5`** (FreeLLMAPI Sonnet auto-routed slot) and updated `const MODEL = "claude-sonnet-4-5";` in both `WF-03 / Prepare AI Input` and `WF-07 / A Prepare AI Input`.
  4. Confirmed URL `http://host.docker.internal:3001/v1/messages`, credential `SmartHire FreeLLM AI` (`VxFY1x4af6Eophlx`), header `anthropic-version: 2023-06-01`, and `timeout: 120000` ms on both `Claude Extract & Match` and `A Claude Decision Support`.
  5. Hardened `Score & Validate` (`WF-03`) and `A Parse Suggestion` (`WF-07`) to extract JSON text from either Anthropic `r.content[].text` or OpenAI `r.choices[0].message.content`.
  6. Saved and Published both workflows; verified `0` remaining placeholders in exported JSONs.
- **Tested?** Endpoint reachability + 54-model enumeration verified live; **actual end-to-end LLM inference has NOT YET BEEN EXECUTED** because `WF-02` submission was blocked by `ERR-004`.
- **Remaining Action & Recommended Repair Procedure:** After resolving `ERR-004`, submit a candidate CV on `/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1` (or trigger `wf-03-screen-cv` on `application_id = e8da408a-04e0-4160-8721-2a85f5cea6cc`, `document_id = e69103b5-d560-48ad-9961-a407300aa9e2`), inspect n8n `WF-03` execution, and verify `operational.applications.ai_match_score IS NOT NULL`. If `claude-sonnet-4-5` returns non-JSON or rate-limits on upstream free providers, switch `MODEL` to `qwen3.6-27b`, `llama-3.3-70b`, or `gemma-4-31b`.

---

### ERR-007 — Missing `Call WF-04` Node in Live Published `WF-03` (`20` vs `21` Nodes)
- **Workflow & Node:** `WF-03 | CV Parsing & AI Screening` (`V2JyLP4DJRwuIS5Q`) — node `Call WF-04` (after `Get Requisition`).
- **Exact Symptom:** Node-by-node comparison between pre-edit backup (`21` nodes) and live post-edit export (`20` nodes) revealed that `Get Requisition` currently has an empty outgoing connection (`"main": [[]]`) and `Call WF-04` (`POST /webhook/wf-04-prepare`) is absent from the published version `09869bf8`.
- **Root Cause:** Restoring version `09869bf8` in n8n reverted to an earlier 20-node snapshot lacking `Call WF-04`.
- **Applied Fix:** Created a complete, sanitized, ready-to-import 21-node file at `workflows_latest/fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` containing all FreeLLMAPI + `claude-sonnet-4-5` fixes **plus** `Call WF-04` reconnected to `Get Requisition`.
- **Tested?** JSON structure and connections verified locally; not imported into live n8n due to handover freeze.
- **Recommended Repair Procedure:** Open `WF-03` (`V2JyLP4DJRwuIS5Q`) in n8n → top-right `...` menu → **Import from File...** → select `workflows_latest/fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` → verify `SmartHire Internal Auth` is selected on `Call WF-04` → click **Save** and **Publish**.

---

### ERR-008 — `WF-05` Google Calendar Integration Unverified Live
- **Workflow & Node:** `WF-05 | Interview Scheduling` (`MEEmBEztUXgNsJEJ`) — `Google FreeBusy`, `Create Calendar Event`, `B Update Event`, `B Delete Event`, `Rollback Calendar Event`.
- **Status:** Placeholders `__SMARTHIRE_INTERVIEW_CALENDAR_ID__` (`primary`) and `__SMARTHIRE_TEST_MAILBOX__` (`smart.hire.ai.test@gmail.com`) are replaced and published, bound to credential `Google Calendar account` (`dfgFYpjtBkFF9OU2`).
- **Tested?** **NOT TESTED LIVE** (no application in `shortlisted` stage yet).
- **Recommended Verification Procedure:** Once an application reaches `shortlisted` via `WF-04`, check n8n Executions for automatic `WF-05` run (triggered by `WF-04 / C Call WF-05`). If `Google FreeBusy` or `Create Calendar Event` fails with `401 invalid_grant` / OAuth token expired, open n8n → Credentials → `Google Calendar account` → click **Sign in with Google** (`smart.hire.ai.test@gmail.com`) to refresh OAuth consent.

---

### ERR-009 — Gotenberg Service (`http://gotenberg:3000`) Unverified Live
- **Workflow & Node:** `WF-03 / Convert DOCX to PDF` & `WF-09 / A Gotenberg PDF`.
- **Status:** Placeholder replaced with `http://gotenberg:3000`.
- **Impact:** PDF CVs in `WF-03` **bypass** Gotenberg (`Is DOCX?` = false → `Extract PDF Text` directly), so `WF-03` works without Gotenberg when uploading `.pdf` resumes. However, `.docx` resumes in `WF-03` and Offer PDF generation in `WF-09 / A Gotenberg PDF` require a running `gotenberg/gotenberg:8` container on the same Docker network as n8n (or reachable via `http://host.docker.internal:3000` if mapped on host).
- **Recommended Repair Procedure:** Run `docker ps` to verify whether a `gotenberg` container is running on n8n's Docker network. If not running, start `docker run -d --name gotenberg --network <n8n_network> gotenberg/gotenberg:8` (or map `-p 3002:3000` and set URL `http://host.docker.internal:3002` in `WF-03` and `WF-09`).

---

### ERR-010 — Browser Session & Origin Cookie Isolation
- **Symptoms Observed:**
  1. Navigating a browser tab directly to `https://dinner-coexist-devourer.ngrok-free.dev/rest/workflows` lacks n8n's SPA `browser-id` header, returns `HTTP 401`, and invalidates the active n8n login session.
  2. Signing into `http://localhost:3005` in external Chrome does not share cookies with the integrated IDE browser, nor are cookies shared between `http://localhost:3005` and `http://127.0.0.1:3005`.
- **Resolution:** Always use **one browser** (external Chrome) and **one consistent hostname** (`http://localhost:3005`), and always use the n8n SPA UI (`/home/workflows`, `/home/executions`) rather than opening `/rest/*` URLs directly.

---

### ERR-001, ERR-002, ERR-003, ERR-011, ERR-012, ERR-013, ERR-014
- **ERR-001 (FIXED & VERIFIED):** Extracted `formatDate` / `formatDateTime` from `"use client"` `Primitives.tsx` into server-safe `src/lib/format.ts` and added `pg.types` string parsers in `src/lib/db/pool.ts`. `/careers` and `/careers/[postingId]` verified `HTTP 200`.
- **ERR-002 (FIXED & VERIFIED):** Wrapped `.input-base` inside `@layer components` in `src/app/globals.css` so Tailwind `ps-9` padding applies properly on `/login`.
- **ERR-003 (FIXED & VERIFIED):** Replaced network-dependent `next/font/google` with system/Arabic font stack and silenced PowerShell `Write-Progress` in `scripts/package-local.mjs`.
- **ERR-011 (CONFIGURED):** Linked `WF-SYS-01` (`BeQNft77lg4s782u`) as `errorWorkflow` on all 15 operational workflows and set `smart.hire.ai.test@gmail.com` in `WF-SYS-01 / Email Admin`.
- **ERR-012 (DESIGN CONSTRAINT):** `WF-13 / Render Template` strips non-`https://` URLs from email action buttons; `fn_mark_notification` does not store `error_message` text.
- **ERR-013 (OPTIONAL / HANDLED):** Add server-only `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env.local` only if private Storage downloads (`/api/documents/[id]/download`) are needed; `automation.audit_logs` `42501` is caught gracefully on `/diagnostics`.
- **ERR-014 (CONFIGURATION):** Port `3000` was occupied by legacy process (`EADDRINUSE`), so run on port `3005` (or stop port `3000` process). Keep `ENABLE_INTERNAL_TESTS=false` for normal candidate/staff UI flow (where n8n chains internal workflows automatically), or set `ENABLE_INTERNAL_TESTS=true` when you want to click manual internal trigger buttons (`Run AI Screening`, `Propose Slot`, `Deliver Offer`, `WF-SVC-01`) directly from the Next.js UI.
