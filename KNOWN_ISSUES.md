# SmartHire AI — Known Issues, Live Diagnostics & Backend Findings

This report documents every verified issue discovered during live connectivity checks against NovaTech Egypt (`78ccc173-460a-4014-b0aa-212ce9de2de7`), Supabase (`ozmdftyonxydqdzbcawx`), and n8n (`https://dinner-coexist-devourer.ngrok-free.dev/webhook`).

---

## 1. Critical Live n8n Findings (Require Owner Approval Before Modifying n8n)
1. **Unreplaced Placeholder in Live `WF-03` (`__SMARTHIRE_ANTHROPIC_MODEL__`):**
   - **Live DB Evidence:** Existing NovaTech application `e8da408a-04e0-4160-8721-2a85f5cea6cc` (`Mariam Hassan` — `Data Analyst`) has:
     `ai_match_details.model = "__SMARTHIRE_ANTHROPIC_MODEL__"`, `failure_reason = "ai_output_invalid"`, `band = "manual_review"`.
   - **Impact:** Live `WF-03` (and likely `WF-07`) still contains the literal placeholder string instead of a valid Anthropic/FreeLLMAPI model name, causing AI screening to fail and fall back to manual review.
   - **Minimal Recommended Fix (in n8n editor, after owner approval):** Replace `"__SMARTHIRE_ANTHROPIC_MODEL__"` in `WF-03 / Prepare AI Input` and `WF-07 / A Prepare AI Input` with the actual configured model name and verify the Anthropic credential.
2. **All 8 NovaTech Notifications Failed (`WF-13` SMTP / Placeholders):**
   - **Live DB Evidence:** `automation.notification_delivery` shows `8 failed`, `0 sent` for NovaTech (`requisition.approved`, `approval.requested`, `candidate.registered`).
   - **Minimal Recommended Fix (in n8n editor, after owner approval):** Inspect recent `WF-13` Executions in n8n and verify SMTP credentials + `__SMARTHIRE_MAIL_FROM__` / `__SMARTHIRE_TEST_MAILBOX__` (`smart.hire.ai.test@gmail.com`) are configured before enabling `ENABLE_INTERNAL_TESTS=true`.

---

## 2. Missing Local Credentials (Not Present in Legacy Test Console `.env`)
Migrated cleanly from `SmartHire_Test_Console/.env` + `prod-ca-2021.crt` into `frontend/.env.local`. The following values were empty in the legacy `.env` and were intentionally NOT invented:
- **`N8N_PORTAL_HEADER_NAME` & `N8N_PORTAL_KEY`:** Required for `WF-02` (`wf-02-candidate-apply` — live probe confirmed HTTP `403 Authorization data is wrong!` when omitted).
- **`N8N_INTERNAL_HEADER_NAME` & `N8N_INTERNAL_KEY`:** Required for all 12 internal endpoints (`WF-03`, `WF-04 prepare`, `WF-05 propose`, `WF-06 request`, `WF-07 prepare`, `WF-08 draft`, `WF-09 deliver`, `WF-10 start`, `WF-11 check`, `WF-12 evaluate`, `WF-13 notify`, `WF-SVC-01` — all live-probed as published and returning HTTP `403` without header auth).
- **Supabase Test Account Passwords:** Intentionally stored outside `.env`. Sign in interactively at `/login` using `admin@example.test`, `hr@example.test`, or `recruiter@example.test`.
- **`SUPABASE_SERVICE_ROLE_KEY` (Optional):** Needed only on the server if downloading private Storage files (`cvs`, `offers`, `docs`) directly via `/api/documents/[id]/download`.

---

## 3. Confirmed SQL & Workflow Contract Constraints
1. **`automation.audit_logs` SELECT Denied (`42501`) for `n8n_worker`:** Confirmed live. Diagnostics safely falls back to `workflow_events` and `notification_delivery`.
2. **WF-05 Has No Manual Slot Picker Endpoint:** Only `wf-05-propose` (Google Calendar FreeBusy auto-slot) and `wf-05-manage` (`reschedule`/`cancel`/`complete`) exist; UI reflects these exact routes.
3. **WF-09 Offer Delivery Atomicity:** `fn_mark_offer_sent` sets `offer_status='sent'` before SMTP runs; UI checks `workflow_events` for `offer.delivery_failed` and warns staff explicitly.
4. **WF-10 / WF-11 Document Policy:** WF-10 creates a 5-item JSON checklist; `fn_ready_to_hire_check` / WF-11 enforce `identity` + `education` + `passed` check; `needs_documents` stores `in_progress`.
5. **WF-13 Link Filter:** `WF-13 / Render Template` only embeds clickable `data.link` URLs starting with `https://`.
6. **Delta Analytics (`b7b3b929-9cda-45b6-bc2e-a3215a913b60`):** Confirmed 0 active memberships; owner-authorized membership required before testing.
7. **Port 3000 Occupied on Build Machine:** Legacy server occupied `127.0.0.1:3000`; new app verified on `127.0.0.1:3005`. Stop the legacy Test Console before using default port 3000.
8. **Git for Windows UAC Requirement:** Official `GitHub CLI (gh) v2.106.1` installed cleanly via `winget`, while `Git.Git v2.56.1.2` requires clicking **Yes** on the Windows Administrator UAC prompt.
