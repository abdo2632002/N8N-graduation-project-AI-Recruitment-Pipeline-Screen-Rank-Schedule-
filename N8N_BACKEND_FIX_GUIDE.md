# SmartHire AI — n8n Integration Fix & FreeLLMAPI Migration Guide

> **Policy:** No live n8n workflow or Supabase database object was modified automatically. Apply the exact changes below inside your n8n editor once approved.

---

## 1. Exact Missing Environment Variables in `frontend/.env.local`

Audited across all workspace files and `D:\ai depi\graduation project\Smart Hire AI\front_end v1\SmartHire_Test_Console\.env`:

| Variable in `frontend/.env.local` | Current Status | Where to Get the Exact Value | Affected Workflows |
|---|---|---|---|
| `N8N_PORTAL_HEADER_NAME` | **Empty / Missing** | n8n → **Credentials** → **`SmartHire Portal Key`** → **Name** field | `WF-02` (`wf-02-candidate-apply`) |
| `N8N_PORTAL_KEY` | **Empty / Missing** | n8n → **Credentials** → **`SmartHire Portal Key`** → **Value** field | `WF-02` (`wf-02-candidate-apply`) |
| `N8N_INTERNAL_HEADER_NAME` | Defaulted (`X-SmartHire-Internal-Key`) — verify match | n8n → **Credentials** → **`SmartHire Internal Key`** → **Name** field | `WF-03`, `WF-04 prepare`, `WF-05 propose`, `WF-06 request`, `WF-07 prepare`, `WF-08 draft`, `WF-09 deliver`, `WF-10 start`, `WF-11 check`, `WF-12 evaluate`, `WF-13 notify`, `WF-SVC-01` |
| `N8N_INTERNAL_KEY` | **Empty / Missing** | n8n → **Credentials** → **`SmartHire Internal Key`** → **Value** field | Same 12 internal endpoints above |
| `ENABLE_INTERNAL_TESTS` | `false` (Safe default) | Change to `true` in `frontend/.env.local` **only after** verifying `WF-13` SMTP & `WF-05` Calendar redirect to `smart.hire.ai.test@gmail.com` | Unlocks internal triggers in UI |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional / Empty | Supabase Dashboard → Project Settings → API → `service_role` (server-only) | Optional: `/api/documents/[id]/download` for private buckets `cvs`/`offers`/`docs` |
| `N8N_EDITOR_URL` | Optional / Empty | Your local n8n URL (e.g. `http://localhost:5678`) | Optional shortcut link in `/diagnostics` |

After saving `D:\front end smart hire\frontend\.env.local`, restart the Next.js server so the updated server environment variables take effect.

---

## 2. Migrating `WF-03` and `WF-07` from Anthropic to Local FreeLLMAPI

### Live Evidence Found in Database
On NovaTech application `e8da408a-04e0-4160-8721-2a85f5cea6cc` (`Mariam Hassan` — `Data Analyst`), `operational.applications.ai_match_details` recorded:
```json
{
  "band": "manual_review",
  "model": "__SMARTHIRE_ANTHROPIC_MODEL__",
  "failure_reason": "ai_output_invalid",
  "recommendation": "human_review_required"
}
```
This confirms that live `WF-03` still contains the unreplaced `"__SMARTHIRE_ANTHROPIC_MODEL__"` placeholder and targets `https://api.anthropic.com/v1/messages`.

### Exact Nodes to Update

| Workflow | Node 1 (Model & Request Body) | Node 2 (HTTP Call) | Node 3 (Response Parsing) |
|---|---|---|---|
| **WF-03** (`CV Parsing & AI Screening`) | `Prepare AI Input` | `Claude Extract & Match` | `Score & Validate` |
| **WF-07** (`Candidate Decision`) | `A Prepare AI Input` | `A Claude Decision Support` | `A Parse Suggestion` |

---

### Option A — FreeLLMAPI Anthropic-Compatible Mode (`/v1/messages`) *(Recommended — Smallest Diff)*

1. **Endpoint URL** (`WF-03 / Claude Extract & Match` & `WF-07 / A Claude Decision Support`):
   - Replace `https://api.anthropic.com/v1/messages` with your FreeLLMAPI endpoint reachable **from n8n**:
     - If n8n runs natively on Windows: `http://127.0.0.1:<FREELMMAPI_PORT>/v1/messages`
     - If n8n runs in Docker Desktop: `http://host.docker.internal:<FREELMMAPI_PORT>/v1/messages` (or `http://<container_name>:<PORT>/v1/messages` on the same Docker network).
2. **Authentication** (same HTTP Request nodes):
   - Switch **Authentication** from `Predefined Credential Type (anthropicApi)` to **`Generic Credential Type → Header Auth`** (or `None` if your local FreeLLMAPI does not require an API key):
     - Header Name: `x-api-key` (or `Authorization` with `Bearer <KEY>`, matching your FreeLLMAPI server).
   - Keep header `anthropic-version: 2023-06-01` and `Content-Type: application/json`.
3. **Model ID** (`WF-03 / Prepare AI Input` line 1 & `WF-07 / A Prepare AI Input` line 1):
   - Replace:
     ```javascript
     const MODEL = "__SMARTHIRE_ANTHROPIC_MODEL__";
     ```
     with the exact model ID returned by your local FreeLLMAPI (`GET http://127.0.0.1:<PORT>/v1/models`).
4. **Request Body:**
   - **No structural change required!** Both nodes already send native Anthropic Messages JSON:
     ```json
     {
       "model": "<YOUR_FREELMMAPI_MODEL_ID>",
       "max_tokens": 2500,
       "temperature": 0,
       "system": "<SYSTEM_PROMPT>",
       "messages": [{ "role": "user", "content": "<USER_PROMPT>" }]
     }
     ```
     *(In `WF-07`, `max_tokens` is `1500`.)*
5. **Response Parsing Hardening** (handles Anthropic `content[].text`, markdown fences, AND OpenAI `choices[0].message.content` fallback):
   - In **`WF-03 / Score & Validate`**, replace:
     ```javascript
     const txt = (r.content || []).filter(x => x.type === 'text').map(x => x.text).join('');
     ```
     with:
     ```javascript
     const txt = Array.isArray(r.content)
       ? r.content.filter(x => x.type === 'text').map(x => x.text).join('')
       : String(r.choices?.[0]?.message?.content || r.response || r.text || '');
     ```
   - In **`WF-07 / A Parse Suggestion`**, replace:
     ```javascript
     const txt = ($input.first().json.content || []).filter(x => x.type === 'text').map(x => x.text).join('');
     ```
     with:
     ```javascript
     const r = $input.first().json;
     const txt = Array.isArray(r.content)
       ? r.content.filter(x => x.type === 'text').map(x => x.text).join('')
       : String(r.choices?.[0]?.message?.content || r.response || r.text || '');
     ```

---

### Option B — If Your Local FreeLLMAPI Only Exposes OpenAI Chat Completions (`/v1/chat/completions`)

Apply steps 1–5 above with these two adjustments:
1. **Endpoint URL:** `http://<HOST>:<PORT>/v1/chat/completions` and remove the `anthropic-version` header (use `Authorization: Bearer <KEY>`).
2. **Request Body** in `WF-03 / Prepare AI Input` and `WF-07 / A Prepare AI Input`: move top-level `system` into `messages[0]`:
   ```javascript
   ai_body: {
     model: MODEL,
     max_tokens: 2500, // 1500 in WF-07
     temperature: 0,
     messages: [
       { role: 'system', content: SYSTEM },
       { role: 'user', content: user }
     ]
   }
   ```

---

## 3. Root-Cause Diagnosis: Why `WF-13` Failed All 8 NovaTech Notifications

Live database check confirmed **8 `failed` and `0` `sent`** rows in `automation.notification_delivery` for NovaTech Egypt (`requisition.approved`, `approval.requested`, `candidate.registered`).

Inspection of `WF-13_Notifications_Reminders.json` (`Send Email` node, lines 161–186) reveals **three exact causes**:

1. **Unreplaced `__SMARTHIRE_*__` Placeholders in `WF-13 / Send Email` (Primary Cause):**
   ```json
   "fromEmail": "={{ \"__SMARTHIRE_MAIL_FROM__\" }}",
   "toEmail": "={{ \"__SMARTHIRE_TEST_MAILBOX__\" || ($json.email) }}"
   ```
   - Just like `WF-03` still had `"__SMARTHIRE_ANTHROPIC_MODEL__"`, if `WF-13` was imported without running `configure.py`:
     - `fromEmail` evaluates literally to `"__SMARTHIRE_MAIL_FROM__"` (rejected immediately by Gmail SMTP).
     - `toEmail` evaluates literally to `"__SMARTHIRE_TEST_MAILBOX__"` (truthy non-empty string in JS `||`, rejected immediately by Gmail SMTP).
2. **Non-Routable `.test` Recipient Emails Without Staging Redirection:**
   - All staging staff accounts end in `.test` (`admin@example.test`, `hr@example.test`, `recruiter@example.test`). If `toEmail` falls back to `$json.email` instead of redirecting to `smart.hire.ai.test@gmail.com`, Gmail SMTP rejects or bounces `.test` addresses.
3. **Gmail SMTP Credential Matching & Silent Error Truncation in SQL:**
   - Ensure `WF-13 / Send Email` is bound to your real **`SmartHire SMTP`** credential (`smtp.gmail.com`, port `465` SSL/TLS or `587` STARTTLS, user `smart.hire.ai.test@gmail.com`, valid 16-character Google App Password with 2FA enabled on the Google account).
   - Set BOTH fields in **`WF-13 / Send Email`** (and similarly in `WF-09 / A Send Offer Email`, `WF-14 / S Send Report`, `WF-SYS-01 / Email Admin`):
     - `fromEmail`: `smart.hire.ai.test@gmail.com`
     - `toEmail`: `smart.hire.ai.test@gmail.com` (staging redirect for all synthetic tests!)
   - **Why DB didn't show the SMTP error text:** `automation.fn_mark_notification(c, n, k, st, err)` in `06_workflow_compatibility.sql` updates `status = 'failed'` without storing the `err` string because `automation.notification_delivery` has no `error_message` column. Check n8n's **Executions → WF-13** error branch output on `Send Email` to confirm the exact SMTP message before retesting.
   - **Bonus check (`WF-13 / Render Template`):** Clickable links (`d.link`) are only rendered in HTML emails when starting with `https://` (`d.link.startsWith('https://')`). Local `http://localhost:3000` links from `WF-06` will be omitted unless an HTTPS URL is configured.
