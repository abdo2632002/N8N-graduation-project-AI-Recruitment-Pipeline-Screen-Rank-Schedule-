import { readQuery } from "@/lib/db/pool";

/**
 * Pre-flight checks that mirror the rules the database functions enforce.
 *
 * The n8n workflows call fn_* RPCs that raise plain business-rule exceptions
 * (INVALID_INPUT, NOT_READY, INVALID_STATE, INVALID_BUDGET_OR_CURRENCY, ...).
 * The workflow's error branch collapses all of them into
 * {"ok": false, "error": "INTERNAL_ERROR"} with HTTP 500, so the user only ever
 * sees a bare server error. These checks run in the app, before the webhook is
 * invoked, and return the same rule code the function would raise, with a
 * message that names the rule.
 */

export type PreflightFailure = {
  ok: false;
  status: number;
  error: string;
  message: string;
  missing?: string[];
  details?: Record<string, unknown>;
};

export type PreflightResult = { ok: true } | PreflightFailure;

const PASS: PreflightResult = { ok: true };

/** wf-06-submit: fn_submit_feedback requires interview.status = 'completed'. */
export async function feedbackPreflight(
  companyId: string,
  interviewId: string
): Promise<PreflightResult> {
  const rows = await readQuery<{ status: string; scheduled_at: string | null }>(
    `select i.status, i.scheduled_at::text as scheduled_at
       from operational.interviews i
      where i.company_id = $1 and i.id = $2`,
    [companyId, interviewId]
  );
  if (rows.length === 0) {
    return { ok: false, status: 404, error: "NOT_FOUND", message: "Interview not found in active company" };
  }
  const status = rows[0].status;
  if (status !== "completed") {
    return {
      ok: false,
      status: 409,
      error: "INVALID_INPUT",
      message: `This interview is "${status}". Mark it completed (Manage interview -> Complete) before submitting feedback.`,
      details: { interview_status: status },
    };
  }
  return PASS;
}

/** wf-08-create: fn_create_offer preconditions. */
export async function offerCreatePreflight(
  companyId: string,
  applicationId: string,
  currency: string,
  salary: number
): Promise<PreflightResult> {
  const rows = await readQuery<{
    stage: string;
    requisition_id: string;
    req_status: string;
    salary_currency: string | null;
    budget: string | null;
    salary_max: string | null;
    existing_offer: boolean;
  }>(
    `select a.stage,
            a.requisition_id,
            j.status as req_status,
            j.salary_currency,
            j.budget::text as budget,
            j.salary_max::text as salary_max,
            exists (
              select 1 from operational.offers o
               where o.company_id = a.company_id
                 and o.application_id = a.id
                 and o.offer_status in ('pending_approval','approved','sent','accepted')
            ) as existing_offer
       from operational.applications a
       join operational.job_requisitions j
         on j.id = a.requisition_id and j.company_id = a.company_id
      where a.company_id = $1 and a.id = $2`,
    [companyId, applicationId]
  );
  if (rows.length === 0) {
    return { ok: false, status: 404, error: "NOT_FOUND", message: "Application not found in active company" };
  }
  const r = rows[0];
  if (r.stage !== "offer") {
    return {
      ok: false,
      status: 409,
      error: "INVALID_INPUT",
      message: `This application is at stage "${r.stage}". An offer can only be created from the "offer" stage.`,
      details: { stage: r.stage },
    };
  }
  if (r.req_status !== "published") {
    return {
      ok: false,
      status: 409,
      error: "JOB_NOT_OPEN",
      message: `The requisition is "${r.req_status}", not published. Reopen it before creating an offer.`,
      details: { requisition_status: r.req_status },
    };
  }
  if (r.existing_offer) {
    return {
      ok: false,
      status: 409,
      error: "DUPLICATE",
      message: "An offer that is pending, approved, sent or accepted already exists for this application.",
    };
  }
  const capRaw = r.budget ?? r.salary_max;
  const cap = capRaw === null ? null : Number(capRaw);
  if (r.salary_currency && currency !== r.salary_currency) {
    return {
      ok: false,
      status: 409,
      error: "INVALID_BUDGET_OR_CURRENCY",
      message: `Offer currency must match the requisition currency (${r.salary_currency}).`,
      details: { requisition_currency: r.salary_currency, offer_currency: currency },
    };
  }
  if (cap === null || !Number.isFinite(cap)) {
    return {
      ok: false,
      status: 409,
      error: "INVALID_BUDGET_OR_CURRENCY",
      message: "The requisition has no budget or salary maximum set, so an offer cannot be priced against it.",
    };
  }
  if (salary > cap) {
    return {
      ok: false,
      status: 409,
      error: "OVER_BUDGET",
      message: `Salary ${salary} is above the requisition budget of ${cap}.`,
      details: { budget: cap, salary },
    };
  }
  return PASS;
}

/** wf-11-confirm: fn_confirm_hire requires stage ready_to_hire and a passing readiness check. */
export async function confirmHirePreflight(
  companyId: string,
  applicationId: string
): Promise<PreflightResult> {
  const rows = await readQuery<{ stage: string }>(
    `select a.stage from operational.applications a where a.company_id = $1 and a.id = $2`,
    [companyId, applicationId]
  );
  if (rows.length === 0) {
    return { ok: false, status: 404, error: "NOT_FOUND", message: "Application not found in active company" };
  }
  if (rows[0].stage !== "ready_to_hire") {
    return {
      ok: false,
      status: 409,
      error: "NOT_READY",
      message: `This application is at stage "${rows[0].stage}". Run the readiness check first; the application must reach "ready_to_hire" before the hire can be confirmed.`,
      details: { stage: rows[0].stage },
    };
  }
  const ready = await readiness(companyId, applicationId);
  if (!ready.ok) return ready;
  return PASS;
}

/**
 * Readiness for wf-11-check. fn_ready_to_hire_check is read-only and returns
 * { ok, missing: [...] }. The workflow only reports a missing-document block
 * through a notification, so the app surfaces it instead.
 */
export async function readiness(
  companyId: string,
  applicationId: string
): Promise<PreflightResult> {
  const rows = await readQuery<{ r: { ok?: boolean; missing?: string[]; reasons?: string[] } | null }>(
    `select operational.fn_ready_to_hire_check($1::uuid, $2::uuid, '["identity","education"]'::jsonb) as r`,
    [companyId, applicationId]
  );
  const r = rows[0]?.r;
  if (!r || r.ok !== false) return PASS;
  const missing = Array.isArray(r.missing) ? r.missing : [];
  const reasons = Array.isArray(r.reasons) ? r.reasons : [];
  const detail = missing.length > 0 ? `Missing documents: ${missing.join(", ")}.` : reasons.join(" ");
  return {
    ok: false,
    status: 409,
    error: "NOT_READY",
    message: `The application is not ready to hire yet. ${detail}`.trim(),
    missing,
    details: { missing, reasons },
  };
}

/** wf-12-close: fn_close_requisition rejects an already closed requisition. */
export async function closeRequisitionPreflight(
  companyId: string,
  requisitionId: string
): Promise<PreflightResult> {
  const rows = await readQuery<{ status: string }>(
    `select j.status from operational.job_requisitions j where j.company_id = $1 and j.id = $2`,
    [companyId, requisitionId]
  );
  if (rows.length === 0) {
    return { ok: false, status: 404, error: "NOT_FOUND", message: "Requisition not found in active company" };
  }
  const status = rows[0].status;
  if (["closed", "cancelled", "rejected"].includes(status)) {
    return {
      ok: false,
      status: 409,
      error: "INVALID_STATE",
      message: `This requisition is already "${status}". Nothing left to close.`,
      details: { requisition_status: status },
    };
  }
  return PASS;
}
