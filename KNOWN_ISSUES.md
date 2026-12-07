# SmartHire AI — Known Issues, Architectural Constraints & Operational Notes

**Version:** `0.2.0-staging` · **Last Updated:** `2026-12-07`

---

## 1. Active Blockers Requiring Action Before Manual E2E Testing

1. **Invalid Masked Value in `frontend/.env.local` (`N8N_PORTAL_KEY` & `N8N_INTERNAL_KEY`) — `ERR-004`:**
   - Currently contains n8n's UI mask string (`__n8n_BLANK_VALUE_...`) instead of the real plaintext key for credential **`SmartHire Internal Auth`** (`HcjtRnmNFIDqSUbX`, header `X-SmartHire-Internal-Key`).
   - Causes `HTTP 403 Authorization data is wrong!` on `/api/public/apply` (`WF-02`) and all 12 internal workflow triggers.
   - **Fix:** Replace both keys in `frontend/.env.local` with the real secret (or set a new secret in n8n Credential `SmartHire Internal Auth` + `frontend/.env.local` — see `CREDENTIAL_SETUP_AR.md`).

2. **Missing `Call WF-04` Node in Live Published `WF-03` (`20` vs `21` Nodes) — `ERR-007`:**
   - Live `WF-03` (`V2JyLP4DJRwuIS5Q`) has all FreeLLMAPI + `claude-sonnet-4-5` fixes published, but `Get Requisition` is not connected to `Call WF-04`.
   - **Fix:** Import `workflows_latest/fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` into `WF-03` in n8n and click **Save** + **Publish**.

3. **`ENABLE_INTERNAL_TESTS=false` Blocks Direct UI Clicks on Internal Endpoints (`ERR-014`):**
   - While `ENABLE_INTERNAL_TESTS=false`, Next.js intentionally blocks direct UI calls to the 12 `"internal"` webhook routes (`wf-03-screen-cv`, `wf-04-prepare`, `wf-05-propose`, `wf-06-request`, `wf-07-prepare`, `wf-08-draft`, `wf-09-deliver`, `wf-10-start`, `wf-11-check`, `wf-12-evaluate`, `wf-13-notify`, `svc-01-transition`) with `HTTP 403 INTERNAL_TESTS_DISABLED`.
   - Note: **Automatic n8n-to-n8n chaining** (e.g., `WF-02 -> WF-03 -> WF-04`, `WF-04 decide -> WF-05 propose`, `WF-08 decide -> WF-09 deliver`) runs inside n8n and works **even when `ENABLE_INTERNAL_TESTS=false`**. However, if you want to manually trigger/retry those internal steps from buttons in the Next.js UI (`/applications/[id]`, `/offers`, `/diagnostics`), set `ENABLE_INTERNAL_TESTS=true` in `frontend/.env.local` (safe now because all emails and calendar invites in n8n are routed to `smart.hire.ai.test@gmail.com`).

---

## 2. Unverified External Services & Runtime Paths (Configured, Not Yet Tested Live)

1. **Live FreeLLMAPI Inference in `WF-03` & `WF-07` (`ERR-006`):**
   - Port `3001` endpoints (`/v1/messages`, `/v1/models`, `/v1/chat/completions`) and 54 available models were verified live, and `claude-sonnet-4-5` is configured and published in `WF-03` and `WF-07`.
   - Actual CV screening & decision-support JSON generation must be verified once `ERR-004` is resolved.
2. **Live Google Calendar OAuth & Event Creation in `WF-05` (`ERR-008`):**
   - Calendar ID (`primary`) and staging attendee (`smart.hire.ai.test@gmail.com`) are configured and published, using `Google Calendar account` (`dfgFYpjtBkFF9OU2`). Live OAuth token validity during FreeBusy + Event Insert has not yet been tested.
3. **Gotenberg Container Reachability (`http://gotenberg:3000`) in `WF-03` (DOCX) & `WF-09` (Offer PDF) (`ERR-009`):**
   - PDF resumes in `WF-03` do **not** need Gotenberg, but `.docx` resumes and `WF-09` Offer PDF generation require a running Gotenberg container reachable from n8n at `http://gotenberg:3000` (or updated host port).

---

## 3. Confirmed Backend / SQL Design Constraints (Do Not Treat as Frontend Bugs)

1. **`automation.audit_logs` `SELECT` Denied (`42501`) for `n8n_worker`:** By design in `07_staging_security.sql`. `/diagnostics` catches `42501` cleanly and displays `automation.workflow_events` + `automation.notification_delivery`.
2. **Custom Schemas Not Exposed in PostgREST:** `operational`, `reporting`, `analytics`, and `automation` are queried exclusively server-side via `pg` Pool (`TLS + prod-ca-2021.crt`, `rejectUnauthorized: true`).
3. **WF-05 Has No Manual Slot Picker Webhook:** Only `wf-05-propose` (auto-slot via Google FreeBusy) and `wf-05-manage` (`reschedule` / `cancel` / `complete`) exist.
4. **WF-09 Offer Sent Atomicity:** `fn_mark_offer_sent` sets `offer_status='sent'` before Gotenberg/SMTP runs; the frontend checks `workflow_events` for `offer.delivery_failed` to surface partial delivery failures honestly.
5. **WF-10 / WF-11 Document Requirements:** `fn_ready_to_hire_check` requires `offer_status='accepted'`, `background_checks.status='passed'`, AND uploaded `identity` + `education` documents.
6. **WF-13 Link Filter & Historical Failed Rows:** `WF-13 / Render Template` only renders clickable action buttons for `https://` links (`http://127.0.0.1:3005` links are omitted from the HTML button). The 8 pre-fix `failed` rows in `automation.notification_delivery` have permanent dedupe keys and remain historical.
7. **ngrok Dynamic URL:** If ngrok restarts and assigns a new domain, update `N8N_WEBHOOK_BASE` in `frontend/.env.local` AND replace `https://dinner-coexist-devourer.ngrok-free.dev/webhook` across inter-workflow HTTP nodes in n8n (or use `http://127.0.0.1:5678/webhook` inside n8n for self-calls!).
8. **Browser Cookie Jar Separation:** Always use external Chrome on a single consistent origin (`http://localhost:3005` OR `http://127.0.0.1:3005`, never mixing the two), and never navigate directly to n8n `/rest/*` URLs in the browser address bar.
9. **Tenant Isolation:** `Delta Analytics` (`b7b3b929-9cda-45b6-bc2e-a3215a913b60`) has `0` active members. Do not test against `Nile Solutions` or `Delta Analytics` without explicit owner authorization.
