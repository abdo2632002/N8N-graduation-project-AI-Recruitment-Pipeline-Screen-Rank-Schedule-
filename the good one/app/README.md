# SmartHire AI — Multi-Tenant Recruitment SaaS (Staging Frontend)

A complete Next.js App Router + TypeScript + Tailwind CSS recruitment platform integrated with the existing **SmartHire AI** Supabase PostgreSQL database and **16 n8n workflows (28 POST webhooks + WF-SYS-01)**.

> **Staging Notice:** This graduation project runs locally on `http://127.0.0.1:3000` with synthetic test data only. Do not run database migrations or re-import workflows automatically on launch.

---

## Quick Start on Windows (3 Steps)

1. **Install dependencies & create `.env.local`:** Double-click `INSTALL_WINDOWS.cmd` (or run `npm.cmd ci`).
2. **Configure local environment & CA cert:** Edit `.env.local` with your authorized values and place `prod-ca-2021.crt` in the application folder.
3. **Start locally:** Double-click `START_WINDOWS.cmd` (or run `npm.cmd run dev`) and open `http://localhost:3000`.

### Full Documentation Guides
- **Master Handover & Development Checkpoint (Arabic):** [SMART_HIRE_FINAL_HANDOVER_AR.md](./SMART_HIRE_FINAL_HANDOVER_AR.md)
- **Complete Manual Testing Guide (Arabic):** [MANUAL_TESTING_GUIDE_AR.md](./MANUAL_TESTING_GUIDE_AR.md)
- **Credential & Auth Setup Guide (Arabic):** [CREDENTIAL_SETUP_AR.md](./CREDENTIAL_SETUP_AR.md)
- **Latest Sanitized n8n Workflow Exports:** [workflows_latest/EXPORT_MANIFEST_AR.md](./workflows_latest/EXPORT_MANIFEST_AR.md)
- **Windows Beginner Guide (Arabic):** [INSTALL_AR.md](./INSTALL_AR.md)
- **Team & Multi-Company Setup (Arabic):** [TEAM_SETUP_AR.md](./TEAM_SETUP_AR.md)
- **Private GitHub Workflow (Arabic):** [GITHUB_SETUP_AR.md](./GITHUB_SETUP_AR.md)
- **Workflow & API Integration Guide:** [API_INTEGRATION_GUIDE.md](./API_INTEGRATION_GUIDE.md) / [WORKFLOW_INTEGRATION.md](./WORKFLOW_INTEGRATION.md)
- **Verification & Test Results:** [TEST_RESULTS.md](./TEST_RESULTS.md)
- **Known Issues & Backend Gaps:** [KNOWN_ISSUES.md](./KNOWN_ISSUES.md)
- **Detailed Error Tracker:** [ERROR_TRACKER.md](./ERROR_TRACKER.md)
- **n8n FreeLLMAPI & WF-13 Fix Guide:** [N8N_BACKEND_FIX_GUIDE.md](./N8N_BACKEND_FIX_GUIDE.md)

---

## Commands (Windows PowerShell)

```powershell
npm.cmd ci                # Install exact pinned dependencies
npm.cmd run dev           # Start local dev server on http://127.0.0.1:3000
npm.cmd run lint          # ESLint check
npm.cmd run typecheck     # TypeScript strict check
npm.cmd test              # Run automated Vitest unit & negative tests
npm.cmd run build         # Production build verification
npm.cmd run start         # Run local production-mode server on 127.0.0.1:3000
npm.cmd run package:local # Build sanitized dist/SmartHire_AI_Local_Setup.zip
```

---

## Feature-to-Workflow & Role Coverage

| Module / Page | Route | Workflows | Roles (`operational.company_members`) |
|---|---|---|---|
| Public Career Portal & CV Upload | `/careers`, `/careers/[postingId]` | WF-02 (`wf-02-candidate-apply`) | Public (server-only Portal Auth) |
| Candidate Offer Response | `/offer/[token]` | WF-09 (`wf-09-respond`) | Public (64-hex token) |
| Dashboard & Live KPIs | `/dashboard` | WF-14, `reporting.*`, `analytics.*` | All active members |
| Jobs, Approvals & Closure | `/jobs`, `/jobs/new`, `/jobs/[id]` | WF-01, WF-12 | Create: Recruiting · Approve: Assigned (≠ creator) · Close: HR/Admin (Force: Admin) |
| Candidates & 360 Profile | `/candidates`, `/candidates/[id]` | Read-only `vw_candidate_360` + Storage download | All active members |
| Application Pipeline & AI Screening | `/applications`, `/applications/[id]` | WF-03, WF-04, WF-05, WF-10, WF-11 | Scoped by role & stage |
| Shortlisting | `/shortlist` | WF-04 (`prepare`, `list`, `decide`) | Admin, HR, Recruiter |
| Interviews & Feedback Rubric | `/interviews`, `/interviews/[id]/feedback` | WF-05 (`propose`, `manage`), WF-06 (`request`, `submit`) | Manage: Recruiting · Submit feedback: Assigned interviewer |
| Hiring Decisions | `/decisions` | WF-07 (`prepare`, `decide`) | Admin, HR |
| Offers Management & Delivery | `/offers` | WF-08 (`draft`, `create`, `decide`), WF-09 (`deliver`) | Create: Admin/HR · Approve: Admin (≠ creator) |
| Background Verification | `/background-checks` | WF-10 (`start`, `upload`, `review`) | Upload: Recruiting · Review: Admin/HR |
| Ready to Hire & Confirmation | `/ready-to-hire` | WF-11 (`check`, `confirm`) | Admin, HR |
| Tasks & Notifications | `/notifications` | WF-13 (`wf-13-notify`) + operational tasks | View: All · Staging test: Admin (opt-in) |
| Reports, CSV & Power BI Guide | `/reports` | WF-14 (`wf-14-report`), `analytics.*` | Admin, HR |
| Company & Team Settings | `/settings` | Read-only (no approved mutation endpoint) | All active members |
| Staging Diagnostics | `/diagnostics` | WF-SVC-01 (opt-in), WF-SYS-01 (read-only) | `company_admin` only |
| System Health Check | `/health`, `/api/health` | Config presence & TLS DB check | Public (no secret values exposed) |
