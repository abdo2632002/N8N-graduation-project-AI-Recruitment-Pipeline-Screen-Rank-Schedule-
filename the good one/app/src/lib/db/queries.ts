import { createHash } from "node:crypto";
import { readQuery } from "@/lib/db/pool";
import type {
  ApplicationDetailsRecord,
  BackgroundCheckRecord,
  CandidateDocumentRecord,
  CandidateRecord,
  CompanyMembership,
  DepartmentRecord,
  InterviewFeedbackRecord,
  InterviewRecord,
  JobPostingRecord,
  MemberRecord,
  NotificationDeliveryRecord,
  OfferRecord,
  ReportKPIs,
  RequisitionApprovalRecord,
  RequisitionOverview,
  StageHistoryRecord,
  WorkflowEventRecord,
} from "@/types/domain";

export async function getUserMemberships(
  userId: string
): Promise<CompanyMembership[]> {
  // NOTE: Do NOT scope memberships by TEST_COMPANY_IDS.
  // A newly onboarded company must appear in Active Company immediately,
  // even before its id is added to any staging allowlist.
  return readQuery<CompanyMembership>(
    `SELECT c.id, c.name, m.role, c.industry, c.country, c.subscription_plan, c.status
     FROM operational.company_members m
     JOIN operational.companies c ON c.id = m.company_id
     WHERE m.user_id = $1::uuid
       AND m.is_active = true
       AND c.status = 'active'
     ORDER BY c.name ASC`,
    [userId]
  );
}

export async function getUserProfile(
  userId: string
): Promise<{ full_name: string | null; preferred_language: string | null } | null> {
  const rows = await readQuery<{
    full_name: string | null;
    preferred_language: string | null;
  }>(
    `SELECT full_name, preferred_language FROM operational.profiles WHERE id = $1::uuid LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function getDepartments(companyId: string): Promise<DepartmentRecord[]> {
  return readQuery<DepartmentRecord>(
    `SELECT d.id, d.company_id, d.name, d.description, d.manager_user_id,
            p.full_name AS manager_name, d.is_active
     FROM operational.departments d
     LEFT JOIN operational.profiles p ON p.id = d.manager_user_id
     WHERE d.company_id = $1::uuid AND d.is_active = true
     ORDER BY d.name ASC`,
    [companyId]
  );
}

export async function getCompanyMembers(companyId: string): Promise<MemberRecord[]> {
  return readQuery<MemberRecord>(
    `SELECT m.id, m.user_id, p.full_name, m.role, m.is_active, m.created_at
     FROM operational.company_members m
     LEFT JOIN operational.profiles p ON p.id = m.user_id
     WHERE m.company_id = $1::uuid AND m.is_active = true
     ORDER BY m.role ASC, p.full_name ASC NULLS LAST`,
    [companyId]
  );
}

export async function getCompanyProfile(companyId: string) {
  const rows = await readQuery<{
    id: string;
    name: string;
    legal_name: string | null;
    industry: string | null;
    company_size: string | null;
    country: string | null;
    city: string | null;
    website: string | null;
    subscription_plan: string;
    status: string;
    created_at: string;
  }>(
    `SELECT id, name, legal_name, industry, company_size, country, city, website,
            subscription_plan, status, created_at
     FROM operational.companies
     WHERE id = $1::uuid
     LIMIT 1`,
    [companyId]
  );
  return rows[0] || null;
}

export async function getRequisitions(companyId: string): Promise<RequisitionOverview[]> {
  return readQuery<RequisitionOverview>(
    `SELECT v.requisition_id, v.company_id, v.department_id, v.department_name,
            v.requisition_code, v.title, v.status, v.headcount, v.created_at, v.updated_at,
            v.application_count::int, v.active_count::int, v.hired_count::int,
            v.posting_count::int, v.published_posting_count::int,
            r.budget, r.salary_currency, r.employment_type, r.work_mode, r.location,
            r.created_by, r.approved_by
     FROM reporting.vw_job_overview v
     JOIN operational.job_requisitions r ON r.id = v.requisition_id AND r.company_id = v.company_id
     WHERE v.company_id = $1::uuid
     ORDER BY v.created_at DESC
     LIMIT 200`,
    [companyId]
  );
}

export async function getRequisitionDetail(companyId: string, requisitionId: string) {
  const [reqRows, approvals, postings, applications] = await Promise.all([
    readQuery<RequisitionOverview & { description: string }>(
      `SELECT v.requisition_id, v.company_id, v.department_id, v.department_name,
              v.requisition_code, v.title, r.description, v.status, v.headcount,
              v.created_at, v.updated_at, v.application_count::int, v.active_count::int,
              v.hired_count::int, v.posting_count::int, v.published_posting_count::int,
              r.budget, r.salary_currency, r.employment_type, r.work_mode, r.location,
              r.created_by, r.approved_by
       FROM reporting.vw_job_overview v
       JOIN operational.job_requisitions r ON r.id = v.requisition_id AND r.company_id = v.company_id
       WHERE v.company_id = $1::uuid AND v.requisition_id = $2::uuid
       LIMIT 1`,
      [companyId, requisitionId]
    ),
    readQuery<RequisitionApprovalRecord>(
      `SELECT a.id, a.requisition_id, a.approver_user_id, p.full_name AS approver_name,
              a.approval_level, a.status, a.comments, a.decided_at, a.created_at
       FROM operational.requisition_approvals a
       LEFT JOIN operational.profiles p ON p.id = a.approver_user_id
       WHERE a.company_id = $1::uuid AND a.requisition_id = $2::uuid
       ORDER BY a.approval_level ASC, a.created_at ASC`,
      [companyId, requisitionId]
    ),
    readQuery<JobPostingRecord>(
      `SELECT id, company_id, requisition_id, posting_title, posting_description,
              channel, public_url, status, published_at, expires_at, created_at
       FROM operational.job_postings
       WHERE company_id = $1::uuid AND requisition_id = $2::uuid
       ORDER BY created_at DESC`,
      [companyId, requisitionId]
    ),
    readQuery<ApplicationDetailsRecord>(
      `SELECT application_id, company_id, application_code, candidate_id, candidate_name,
              requisition_id, job_title, department_id, stage, status, applied_at,
              ai_match_score, assigned_recruiter, updated_at,
              interview_count::int, offer_count::int, latest_offer_status,
              background_check_count::int, background_passed_count::int, last_stage_changed_at
       FROM reporting.vw_application_details
       WHERE company_id = $1::uuid AND requisition_id = $2::uuid
       ORDER BY ai_match_score DESC NULLS LAST, applied_at DESC
       LIMIT 200`,
      [companyId, requisitionId]
    ),
  ]);

  if (!reqRows[0]) return null;
  const closureCheck = await readQuery<{ r: Record<string, unknown> }>(
    `SELECT operational.fn_requisition_closure_check($1::uuid, $2::uuid) AS r`,
    [companyId, requisitionId]
  ).catch(() => []);

  return {
    requisition: reqRows[0],
    approvals,
    postings,
    applications,
    closureCheck: closureCheck[0]?.r || null,
  };
}

export async function getApprovalsInbox(
  companyId: string
): Promise<RequisitionApprovalRecord[]> {
  return readQuery<RequisitionApprovalRecord>(
    `SELECT a.id, a.requisition_id, r.title AS requisition_title, r.status AS requisition_status,
            r.created_by, a.approver_user_id, p.full_name AS approver_name,
            a.approval_level, a.status, a.comments, a.decided_at, a.created_at
     FROM operational.requisition_approvals a
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     LEFT JOIN operational.profiles p ON p.id = a.approver_user_id
     WHERE a.company_id = $1::uuid
     ORDER BY CASE WHEN a.status = 'pending' THEN 0 ELSE 1 END, a.created_at DESC
     LIMIT 200`,
    [companyId]
  );
}

// Public Career Portal reads — published postings for any active company.
// Not restricted to TEST_COMPANY_IDS so a freshly onboarded company's
// published requisition is reachable at its Career Portal URL.
export async function getPublishedJobPostings(): Promise<JobPostingRecord[]> {
  return readQuery<JobPostingRecord>(
    `SELECT p.id, p.company_id, c.name AS company_name, p.requisition_id,
            d.name AS department_name, p.posting_title, p.posting_description,
            p.channel, p.public_url, p.status, r.employment_type, r.work_mode,
            r.location, r.headcount, p.published_at, p.expires_at, p.created_at
     FROM operational.job_postings p
     JOIN operational.job_requisitions r ON r.id = p.requisition_id AND r.company_id = p.company_id
     JOIN operational.companies c ON c.id = p.company_id
     LEFT JOIN operational.departments d ON d.id = r.department_id AND d.company_id = r.company_id
     WHERE p.status = 'published'
       AND r.status = 'published'
       AND c.status = 'active'
       AND (p.expires_at IS NULL OR p.expires_at > now())
     ORDER BY p.published_at DESC NULLS LAST, p.created_at DESC
     LIMIT 100`
  );
}

export async function getPublishedJobPostingById(
  postingId: string
): Promise<JobPostingRecord | null> {
  const rows = await readQuery<JobPostingRecord>(
    `SELECT p.id, p.company_id, c.name AS company_name, p.requisition_id,
            d.name AS department_name, p.posting_title, p.posting_description,
            p.channel, p.public_url, p.status, r.employment_type, r.work_mode,
            r.location, r.headcount, p.published_at, p.expires_at, p.created_at
     FROM operational.job_postings p
     JOIN operational.job_requisitions r ON r.id = p.requisition_id AND r.company_id = p.company_id
     JOIN operational.companies c ON c.id = p.company_id
     LEFT JOIN operational.departments d ON d.id = r.department_id AND d.company_id = r.company_id
     WHERE p.id = $1::uuid
       AND p.status = 'published'
       AND r.status = 'published'
       AND c.status = 'active'
       AND (p.expires_at IS NULL OR p.expires_at > now())
     LIMIT 1`,
    [postingId]
  );
  return rows[0] || null;
}

export async function getCandidates(
  companyId: string,
  search?: string
): Promise<CandidateRecord[]> {
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    return readQuery<CandidateRecord>(
      `SELECT candidate_id, company_id, full_name, email, phone, country, city,
              current_job_title, current_company, total_experience, skills, education,
              languages, source, ai_profile_summary, created_at, updated_at,
              application_count::int, active_application_count::int, applications,
              document_count::int, documents
       FROM reporting.vw_candidate_360
       WHERE company_id = $1::uuid
         AND (full_name ILIKE $2 OR coalesce(email, '') ILIKE $2 OR coalesce(current_job_title, '') ILIKE $2)
       ORDER BY created_at DESC
       LIMIT 200`,
      [companyId, q]
    );
  }
  return readQuery<CandidateRecord>(
    `SELECT candidate_id, company_id, full_name, email, phone, country, city,
            current_job_title, current_company, total_experience, skills, education,
            languages, source, ai_profile_summary, created_at, updated_at,
            application_count::int, active_application_count::int, applications,
            document_count::int, documents
     FROM reporting.vw_candidate_360
     WHERE company_id = $1::uuid
     ORDER BY created_at DESC
     LIMIT 200`,
    [companyId]
  );
}

export async function getCandidateDetail(companyId: string, candidateId: string) {
  const [rows, docs] = await Promise.all([
    readQuery<CandidateRecord>(
      `SELECT candidate_id, company_id, full_name, email, phone, country, city,
              current_job_title, current_company, total_experience, skills, education,
              languages, source, ai_profile_summary, created_at, updated_at,
              application_count::int, active_application_count::int, applications,
              document_count::int, documents
       FROM reporting.vw_candidate_360
       WHERE company_id = $1::uuid AND candidate_id = $2::uuid
       LIMIT 1`,
      [companyId, candidateId]
    ),
    readQuery<CandidateDocumentRecord>(
      `SELECT id, candidate_id, document_type, document_subtype, file_name,
              storage_path, mime_type, file_size, ai_extracted_data, uploaded_by, created_at
       FROM operational.candidate_documents
       WHERE company_id = $1::uuid AND candidate_id = $2::uuid
       ORDER BY created_at DESC`,
      [companyId, candidateId]
    ),
  ]);
  if (!rows[0]) return null;
  return { candidate: rows[0], documents: docs };
}

export async function getApplications(
  companyId: string,
  filters?: { stage?: string; requisitionId?: string; search?: string }
): Promise<ApplicationDetailsRecord[]> {
  const conditions = ["v.company_id = $1::uuid"];
  const params: unknown[] = [companyId];

  if (filters?.stage) {
    params.push(filters.stage);
    conditions.push(`v.stage = $${params.length}`);
  }
  if (filters?.requisitionId) {
    params.push(filters.requisitionId);
    conditions.push(`v.requisition_id = $${params.length}::uuid`);
  }
  if (filters?.search && filters.search.trim()) {
    params.push(`%${filters.search.trim()}%`);
    conditions.push(
      `(v.candidate_name ILIKE $${params.length} OR v.job_title ILIKE $${params.length} OR v.application_code ILIKE $${params.length})`
    );
  }

  return readQuery<ApplicationDetailsRecord>(
    `SELECT v.application_id, v.company_id, v.application_code, v.candidate_id, v.candidate_name,
            c.email AS candidate_email, c.phone AS candidate_phone,
            v.requisition_id, v.job_title, v.department_id, v.stage, v.status, v.applied_at,
            v.ai_match_score, a.ai_match_details, a.decision_status, a.decision_reason, a.decision_at,
            v.assigned_recruiter, v.updated_at,
            v.interview_count::int, v.offer_count::int, v.latest_offer_status,
            v.background_check_count::int, v.background_passed_count::int, v.last_stage_changed_at
     FROM reporting.vw_application_details v
     JOIN operational.applications a ON a.id = v.application_id AND a.company_id = v.company_id
     JOIN operational.candidates c ON c.id = v.candidate_id AND c.company_id = v.company_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY v.applied_at DESC
     LIMIT 250`,
    params
  );
}

export async function getApplicationDetail(
  companyId: string,
  applicationId: string
) {
  const appRows = await readQuery<ApplicationDetailsRecord>(
    `SELECT v.application_id, v.company_id, v.application_code, v.candidate_id, v.candidate_name,
            c.email AS candidate_email, c.phone AS candidate_phone,
            v.requisition_id, v.job_title, v.department_id, v.stage, v.status, v.applied_at,
            v.ai_match_score, a.ai_match_details, a.decision_status, a.decision_reason, a.decision_at,
            v.assigned_recruiter, v.updated_at,
            v.interview_count::int, v.offer_count::int, v.latest_offer_status,
            v.background_check_count::int, v.background_passed_count::int, v.last_stage_changed_at
     FROM reporting.vw_application_details v
     JOIN operational.applications a ON a.id = v.application_id AND a.company_id = v.company_id
     JOIN operational.candidates c ON c.id = v.candidate_id AND c.company_id = v.company_id
     WHERE v.company_id = $1::uuid AND v.application_id = $2::uuid
     LIMIT 1`,
    [companyId, applicationId]
  );

  const app = appRows[0];
  if (!app) return null;

  const [
    stageHistory,
    documents,
    interviews,
    feedback,
    offers,
    backgroundChecks,
    aiDecisionEvents,
    readinessCheck,
    feedbackAggregate,
  ] = await Promise.all([
    readQuery<StageHistoryRecord>(
      `SELECT h.id, h.application_id, h.from_stage, h.to_stage, h.changed_by,
              p.full_name AS changed_by_name, h.comments, h.changed_at
       FROM operational.application_stage_history h
       LEFT JOIN operational.profiles p ON p.id = h.changed_by
       WHERE h.company_id = $1::uuid AND h.application_id = $2::uuid
       ORDER BY h.changed_at ASC`,
      [companyId, applicationId]
    ),
    readQuery<CandidateDocumentRecord>(
      `SELECT id, candidate_id, document_type, document_subtype, file_name,
              storage_path, mime_type, file_size, ai_extracted_data, uploaded_by, created_at
       FROM operational.candidate_documents
       WHERE company_id = $1::uuid AND candidate_id = $2::uuid
       ORDER BY created_at DESC`,
      [companyId, app.candidate_id]
    ),
    readQuery<InterviewRecord>(
      `SELECT i.id, i.company_id, i.application_id, i.interview_type, i.scheduled_at,
              i.duration_minutes, i.location, i.meeting_url, i.calendar_event_id,
              i.status, i.interviewer_user_id, p.full_name AS interviewer_name,
              i.feedback_summary, i.created_at,
              EXISTS(
                SELECT 1 FROM operational.interview_feedback f
                WHERE f.company_id = i.company_id AND f.interview_id = i.id
              ) AS feedback_submitted
       FROM operational.interviews i
       LEFT JOIN operational.profiles p ON p.id = i.interviewer_user_id
       WHERE i.company_id = $1::uuid AND i.application_id = $2::uuid
       ORDER BY i.scheduled_at DESC NULLS LAST`,
      [companyId, applicationId]
    ),
    readQuery<InterviewFeedbackRecord>(
      `SELECT f.id, f.interview_id, f.interviewer_user_id, p.full_name AS interviewer_name,
              f.technical_score, f.communication_score, f.problem_solving_score,
              f.experience_score, f.culture_score, f.overall_score, f.recommendation,
              f.comments, f.created_at
       FROM operational.interview_feedback f
       JOIN operational.interviews i ON i.id = f.interview_id AND i.company_id = f.company_id
       LEFT JOIN operational.profiles p ON p.id = f.interviewer_user_id
       WHERE f.company_id = $1::uuid AND i.application_id = $2::uuid
       ORDER BY f.created_at DESC`,
      [companyId, applicationId]
    ),
    readQuery<OfferRecord>(
      `SELECT o.id, o.company_id, o.application_id, o.offer_version, o.job_title,
              o.salary, o.currency, o.employment_type, o.start_date, o.benefits,
              o.terms, o.valid_days, o.offer_status, o.approved_by,
              pa.full_name AS approved_by_name, o.created_by,
              pc.full_name AS created_by_name, o.sent_at, o.responded_at,
              o.expires_at, o.offer_document_path, o.created_at,
              EXISTS(
                SELECT 1 FROM automation.workflow_events e
                WHERE e.company_id = o.company_id AND e.entity_id = o.id
                  AND e.event_type = 'offer.delivery_failed'
              ) AS delivery_failed
       FROM operational.offers o
       LEFT JOIN operational.profiles pa ON pa.id = o.approved_by
       LEFT JOIN operational.profiles pc ON pc.id = o.created_by
       WHERE o.company_id = $1::uuid AND o.application_id = $2::uuid
       ORDER BY o.offer_version DESC`,
      [companyId, applicationId]
    ),
    readQuery<BackgroundCheckRecord>(
      `SELECT id, company_id, application_id, check_type, provider_name, status,
              result_summary, checklist, initiated_at, completed_at, created_at
       FROM operational.background_checks
       WHERE company_id = $1::uuid AND application_id = $2::uuid
       ORDER BY created_at DESC`,
      [companyId, applicationId]
    ),
    readQuery<WorkflowEventRecord>(
      `SELECT id, company_id, event_key, event_type, entity_type, entity_id, payload,
              status, error_message, attempt_count, created_at, processed_at
       FROM automation.workflow_events
       WHERE company_id = $1::uuid AND entity_id = $2::uuid
         AND event_type = 'decision.ai_suggestion'
       ORDER BY created_at DESC
       LIMIT 3`,
      [companyId, applicationId]
    ),
    readQuery<{ r: { ok: boolean; missing: string[] } }>(
      `SELECT operational.fn_ready_to_hire_check($1::uuid, $2::uuid, '["identity","education"]'::jsonb) AS r`,
      [companyId, applicationId]
    ).catch(() => []),
    readQuery<{
      r: { complete: boolean; avg_overall: number | null; count: number; expected: number };
    }>(
      `SELECT operational.fn_aggregate_feedback($1::uuid, $2::uuid) AS r`,
      [companyId, applicationId]
    ).catch(() => []),
  ]);

  return {
    application: app,
    stageHistory,
    documents,
    interviews,
    feedback,
    offers,
    backgroundChecks,
    aiDecisionSuggestion: aiDecisionEvents[0]?.payload || null,
    readiness: readinessCheck[0]?.r || null,
    feedbackAggregate: feedbackAggregate[0]?.r || null,
  };
}

export async function getInterviews(companyId: string): Promise<InterviewRecord[]> {
  return readQuery<InterviewRecord>(
    `SELECT i.id, i.company_id, i.application_id, a.candidate_id, c.full_name AS candidate_name,
            r.title AS job_title, i.interview_type, i.scheduled_at, i.duration_minutes,
            i.location, i.meeting_url, i.calendar_event_id, i.status, i.interviewer_user_id,
            p.full_name AS interviewer_name, i.feedback_summary, i.created_at,
            EXISTS(
              SELECT 1 FROM operational.interview_feedback f
              WHERE f.company_id = i.company_id AND f.interview_id = i.id
                AND f.interviewer_user_id = i.interviewer_user_id
            ) AS feedback_submitted
     FROM operational.interviews i
     JOIN operational.applications a ON a.id = i.application_id AND a.company_id = i.company_id
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     LEFT JOIN operational.profiles p ON p.id = i.interviewer_user_id
     WHERE i.company_id = $1::uuid
     ORDER BY i.scheduled_at DESC NULLS LAST, i.created_at DESC
     LIMIT 200`,
    [companyId]
  );
}

export async function getInterviewDetail(companyId: string, interviewId: string) {
  const [rows, feedback] = await Promise.all([
    readQuery<InterviewRecord>(
      `SELECT i.id, i.company_id, i.application_id, a.candidate_id, c.full_name AS candidate_name,
              r.title AS job_title, i.interview_type, i.scheduled_at, i.duration_minutes,
              i.location, i.meeting_url, i.calendar_event_id, i.status, i.interviewer_user_id,
              p.full_name AS interviewer_name, i.feedback_summary, i.created_at,
              EXISTS(
                SELECT 1 FROM operational.interview_feedback f
                WHERE f.company_id = i.company_id AND f.interview_id = i.id
                  AND f.interviewer_user_id = i.interviewer_user_id
              ) AS feedback_submitted
       FROM operational.interviews i
       JOIN operational.applications a ON a.id = i.application_id AND a.company_id = i.company_id
       JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       LEFT JOIN operational.profiles p ON p.id = i.interviewer_user_id
       WHERE i.company_id = $1::uuid AND i.id = $2::uuid
       LIMIT 1`,
      [companyId, interviewId]
    ),
    readQuery<InterviewFeedbackRecord>(
      `SELECT f.id, f.interview_id, f.interviewer_user_id, p.full_name AS interviewer_name,
              f.technical_score, f.communication_score, f.problem_solving_score,
              f.experience_score, f.culture_score, f.overall_score, f.recommendation,
              f.comments, f.created_at
       FROM operational.interview_feedback f
       LEFT JOIN operational.profiles p ON p.id = f.interviewer_user_id
       WHERE f.company_id = $1::uuid AND f.interview_id = $2::uuid
       ORDER BY f.created_at DESC`,
      [companyId, interviewId]
    ),
  ]);
  if (!rows[0]) return null;
  return { interview: rows[0], feedback };
}

export async function getDecisionQueue(companyId: string) {
  return readQuery<{
    application_id: string;
    candidate_id: string;
    candidate_name: string;
    job_title: string;
    stage: string;
    ai_match_score: number | null;
    decision_status: string | null;
    decision_reason: string | null;
    decision_at: string | null;
    aggregate: { complete: boolean; avg_overall: number | null; count: number; expected: number };
    ai_suggestion: Record<string, unknown> | null;
  }>(
    `SELECT a.id AS application_id, a.candidate_id, c.full_name AS candidate_name,
            r.title AS job_title, a.stage, a.ai_match_score,
            a.decision_status, a.decision_reason, a.decision_at,
            operational.fn_aggregate_feedback(a.company_id, a.id) AS aggregate,
            (SELECT e.payload FROM automation.workflow_events e
             WHERE e.company_id = a.company_id AND e.entity_id = a.id
               AND e.event_type = 'decision.ai_suggestion'
             ORDER BY e.created_at DESC LIMIT 1) AS ai_suggestion
     FROM operational.applications a
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     WHERE a.company_id = $1::uuid
       AND (a.stage = 'interview' OR a.decision_status IS NOT NULL)
     ORDER BY CASE WHEN a.stage = 'interview' THEN 0 ELSE 1 END, a.updated_at DESC
     LIMIT 150`,
    [companyId]
  );
}

export async function getOffers(companyId: string): Promise<OfferRecord[]> {
  return readQuery<OfferRecord>(
    `SELECT o.id, o.company_id, o.application_id, a.candidate_id, c.full_name AS candidate_name,
            a.requisition_id, coalesce(r.budget, r.salary_max) AS requisition_budget,
            r.salary_currency AS requisition_currency,
            o.offer_version, o.job_title, o.salary, o.currency, o.employment_type,
            o.start_date, o.benefits, o.terms, o.valid_days, o.offer_status,
            o.approved_by, pa.full_name AS approved_by_name,
            o.created_by, pc.full_name AS created_by_name,
            o.sent_at, o.responded_at, o.expires_at, o.offer_document_path, o.created_at,
            EXISTS(
              SELECT 1 FROM automation.workflow_events e
              WHERE e.company_id = o.company_id AND e.entity_id = o.id
                AND e.event_type = 'offer.delivery_failed'
            ) AS delivery_failed
     FROM operational.offers o
     JOIN operational.applications a ON a.id = o.application_id AND a.company_id = o.company_id
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     LEFT JOIN operational.profiles pa ON pa.id = o.approved_by
     LEFT JOIN operational.profiles pc ON pc.id = o.created_by
     WHERE o.company_id = $1::uuid
     ORDER BY o.created_at DESC
     LIMIT 200`,
    [companyId]
  );
}

export async function getOfferEligibleApplications(companyId: string) {
  return readQuery<{
    application_id: string;
    candidate_name: string;
    job_title: string;
    budget: number | null;
    salary_currency: string | null;
  }>(
    `SELECT a.id AS application_id, c.full_name AS candidate_name, r.title AS job_title,
            coalesce(r.budget, r.salary_max) AS budget, coalesce(r.salary_currency, 'EGP') AS salary_currency
     FROM operational.applications a
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     WHERE a.company_id = $1::uuid
       AND a.stage = 'offer'
       AND r.status = 'published'
     ORDER BY a.updated_at DESC`,
    [companyId]
  );
}

// Public candidate offer lookup strictly by SHA-256 hash of 64-hex token
export async function getPublicOfferByToken(token: string) {
  if (!/^[0-9a-f]{64}$/i.test(token)) return null;
  const hash = createHash("sha256").update(token.toLowerCase()).digest("hex");
  const rows = await readQuery<{
    company_name: string;
    candidate_name: string;
    job_title: string;
    salary: number;
    currency: string;
    employment_type: string;
    start_date: string | null;
    benefits: string[];
    terms: string | null;
    valid_days: number;
    offer_status: string;
    expires_at: string | null;
  }>(
    `SELECT co.name AS company_name, c.full_name AS candidate_name,
            o.job_title, o.salary, o.currency, o.employment_type,
            o.start_date, o.benefits, o.terms, o.valid_days,
            o.offer_status, o.expires_at
     FROM operational.offers o
     JOIN operational.applications a ON a.id = o.application_id AND a.company_id = o.company_id
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.companies co ON co.id = o.company_id
     WHERE o.response_token_hash = $1
     LIMIT 1`,
    [hash]
  );
  return rows[0] || null;
}

export async function getBackgroundChecks(companyId: string) {
  const [checks, eligibleApps, docs] = await Promise.all([
    readQuery<BackgroundCheckRecord>(
      `SELECT b.id, b.company_id, b.application_id, a.candidate_id, c.full_name AS candidate_name,
              r.title AS job_title, a.stage AS application_stage,
              b.check_type, b.provider_name, b.status, b.result_summary,
              b.checklist, b.initiated_at, b.completed_at, b.created_at
       FROM operational.background_checks b
       JOIN operational.applications a ON a.id = b.application_id AND a.company_id = b.company_id
       JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       WHERE b.company_id = $1::uuid
       ORDER BY b.created_at DESC
       LIMIT 200`,
      [companyId]
    ),
    readQuery<{
      application_id: string;
      candidate_id: string;
      candidate_name: string;
      job_title: string;
      stage: string;
    }>(
      `SELECT a.id AS application_id, a.candidate_id, c.full_name AS candidate_name,
              r.title AS job_title, a.stage
       FROM operational.applications a
       JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       WHERE a.company_id = $1::uuid
         AND a.stage IN ('offer_accepted', 'background_check', 'ready_to_hire')
       ORDER BY a.updated_at DESC`,
      [companyId]
    ),
    readQuery<CandidateDocumentRecord>(
      `SELECT d.id, d.candidate_id, d.document_type, d.document_subtype, d.file_name,
              d.storage_path, d.mime_type, d.file_size, d.ai_extracted_data, d.uploaded_by, d.created_at
       FROM operational.candidate_documents d
       WHERE d.company_id = $1::uuid AND d.document_type <> 'resume'
       ORDER BY d.created_at DESC
       LIMIT 200`,
      [companyId]
    ),
  ]);
  return { checks, eligibleApps, documents: docs };
}

export async function getReadyToHireQueue(companyId: string) {
  return readQuery<{
    application_id: string;
    candidate_id: string;
    candidate_name: string;
    job_title: string;
    requisition_id: string;
    headcount: number;
    hired_count: number;
    stage: string;
    offer_start_date: string | null;
    readiness: { ok: boolean; missing: string[] };
  }>(
    `SELECT a.id AS application_id, a.candidate_id, c.full_name AS candidate_name,
            r.title AS job_title, r.id AS requisition_id, r.headcount,
            (SELECT count(*)::int FROM operational.applications x
             WHERE x.company_id = r.company_id AND x.requisition_id = r.id AND x.stage = 'hired') AS hired_count,
            a.stage,
            (SELECT o.start_date::text FROM operational.offers o
             WHERE o.company_id = a.company_id AND o.application_id = a.id AND o.offer_status = 'accepted'
             ORDER BY o.offer_version DESC LIMIT 1) AS offer_start_date,
            operational.fn_ready_to_hire_check(a.company_id, a.id, '["identity","education"]'::jsonb) AS readiness
     FROM operational.applications a
     JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
     WHERE a.company_id = $1::uuid
       AND a.stage IN ('background_check', 'ready_to_hire', 'hired')
     ORDER BY CASE a.stage WHEN 'ready_to_hire' THEN 0 WHEN 'background_check' THEN 1 ELSE 2 END,
              a.updated_at DESC
     LIMIT 150`,
    [companyId]
  );
}

export async function getNotificationsAndTasks(
  companyId: string,
  userId: string
) {
  const [deliveries, pendingApprovals, pendingFeedback, pendingOffers, events] =
    await Promise.all([
      readQuery<NotificationDeliveryRecord>(
        `SELECT id, company_id, dedupe_key, status, lease_until, updated_at
         FROM automation.notification_delivery
         WHERE company_id = $1::uuid
         ORDER BY updated_at DESC
         LIMIT 100`,
        [companyId]
      ),
      readQuery<{
        id: string;
        requisition_id: string;
        title: string;
        created_at: string;
      }>(
        `SELECT a.id, a.requisition_id, r.title, a.created_at
         FROM operational.requisition_approvals a
         JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
         WHERE a.company_id = $1::uuid AND a.approver_user_id = $2::uuid
           AND a.status = 'pending' AND r.status = 'pending_approval'
         ORDER BY a.created_at ASC`,
        [companyId, userId]
      ),
      readQuery<{
        interview_id: string;
        candidate_name: string;
        job_title: string;
        scheduled_at: string | null;
      }>(
        `SELECT i.id AS interview_id, c.full_name AS candidate_name, r.title AS job_title, i.scheduled_at
         FROM operational.interviews i
         JOIN operational.applications a ON a.id = i.application_id AND a.company_id = i.company_id
         JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
         JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
         WHERE i.company_id = $1::uuid AND i.interviewer_user_id = $2::uuid
           AND i.status = 'completed'
           AND NOT EXISTS (
             SELECT 1 FROM operational.interview_feedback f
             WHERE f.company_id = i.company_id AND f.interview_id = i.id AND f.interviewer_user_id = $2::uuid
           )
         ORDER BY i.scheduled_at DESC NULLS LAST`,
        [companyId, userId]
      ),
      readQuery<{
        offer_id: string;
        job_title: string;
        candidate_name: string;
        created_by: string | null;
        created_at: string;
      }>(
        `SELECT o.id AS offer_id, o.job_title, c.full_name AS candidate_name, o.created_by, o.created_at
         FROM operational.offers o
         JOIN operational.applications a ON a.id = o.application_id AND a.company_id = o.company_id
         JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
         WHERE o.company_id = $1::uuid AND o.offer_status = 'pending_approval'
           AND o.created_by IS DISTINCT FROM $2::uuid
         ORDER BY o.created_at ASC`,
        [companyId, userId]
      ),
      readQuery<WorkflowEventRecord>(
        `SELECT id, company_id, event_key, event_type, entity_type, entity_id, payload,
                status, error_message, attempt_count, created_at, processed_at
         FROM automation.workflow_events
         WHERE company_id = $1::uuid
         ORDER BY created_at DESC
         LIMIT 50`,
        [companyId]
      ),
    ]);

  return {
    deliveries,
    pendingApprovals,
    pendingFeedback,
    pendingOffers,
    events,
  };
}

export async function getDashboardSummary(companyId: string, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const [
    companyOverview,
    kpisRows,
    stageBreakdown,
    openJobs,
    upcomingInterviews,
    recentOffers,
    pendingApprovals,
    recentEvents,
  ] = await Promise.all([
    readQuery<{
      company_id: string;
      name: string;
      active_members: number;
      active_departments: number;
      requisition_count: number;
      application_count: number;
    }>(
      `SELECT company_id, name, active_members::int, active_departments::int,
              requisition_count::int, application_count::int
       FROM reporting.vw_company_overview
       WHERE company_id = $1::uuid LIMIT 1`,
      [companyId]
    ),
    readQuery<{ k: ReportKPIs }>(
      `SELECT reporting.fn_report_kpis($1::uuid, $2::date, $3::date, NULL) AS k`,
      [companyId, ninetyDaysAgo, today]
    ).catch(() => []),
    readQuery<{ stage: string; count: number }>(
      `SELECT stage, count(*)::int AS count
       FROM analytics.fact_applications
       WHERE company_id = $1::uuid
       GROUP BY stage`,
      [companyId]
    ),
    readQuery<RequisitionOverview>(
      `SELECT requisition_id, company_id, department_id, department_name, requisition_code,
              title, status, headcount, created_at, updated_at,
              application_count::int, active_count::int, hired_count::int,
              posting_count::int, published_posting_count::int
       FROM reporting.vw_job_overview
       WHERE company_id = $1::uuid AND status IN ('published', 'pending_approval')
       ORDER BY created_at DESC
       LIMIT 6`,
      [companyId]
    ),
    readQuery<InterviewRecord>(
      `SELECT i.id, i.company_id, i.application_id, c.full_name AS candidate_name,
              r.title AS job_title, i.interview_type, i.scheduled_at, i.duration_minutes,
              i.meeting_url, i.status, i.interviewer_user_id, p.full_name AS interviewer_name,
              i.location, i.calendar_event_id, i.feedback_summary, i.created_at
       FROM operational.interviews i
       JOIN operational.applications a ON a.id = i.application_id AND a.company_id = i.company_id
       JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       LEFT JOIN operational.profiles p ON p.id = i.interviewer_user_id
       WHERE i.company_id = $1::uuid AND i.status IN ('scheduled', 'rescheduled')
       ORDER BY i.scheduled_at ASC NULLS LAST
       LIMIT 6`,
      [companyId]
    ),
    readQuery<OfferRecord>(
      `SELECT o.id, o.company_id, o.application_id, c.full_name AS candidate_name,
              o.offer_version, o.job_title, o.salary, o.currency, o.employment_type,
              o.start_date, o.benefits, o.terms, o.valid_days, o.offer_status,
              o.approved_by, o.created_by, o.sent_at, o.responded_at, o.expires_at,
              o.offer_document_path, o.created_at
       FROM operational.offers o
       JOIN operational.applications a ON a.id = o.application_id AND a.company_id = o.company_id
       JOIN operational.candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       WHERE o.company_id = $1::uuid
       ORDER BY o.created_at DESC
       LIMIT 5`,
      [companyId]
    ),
    readQuery<{ id: string; requisition_id: string; title: string; created_at: string }>(
      `SELECT a.id, a.requisition_id, r.title, a.created_at
       FROM operational.requisition_approvals a
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       WHERE a.company_id = $1::uuid AND a.status = 'pending' AND r.status = 'pending_approval'
         AND a.approver_user_id = $2::uuid
       ORDER BY a.created_at ASC
       LIMIT 6`,
      [companyId, userId]
    ),
    readQuery<WorkflowEventRecord>(
      `SELECT id, company_id, event_key, event_type, entity_type, entity_id, payload,
              status, error_message, attempt_count, created_at, processed_at
       FROM automation.workflow_events
       WHERE company_id = $1::uuid
       ORDER BY created_at DESC
       LIMIT 10`,
      [companyId]
    ),
  ]);

  return {
    overview: companyOverview[0] || null,
    kpis: kpisRows[0]?.k || null,
    period: { from: ninetyDaysAgo, to: today },
    stageBreakdown,
    openJobs,
    upcomingInterviews,
    recentOffers,
    pendingApprovals,
    recentEvents,
  };
}

export async function getAnalyticsReport(companyId: string, from: string, to: string) {
  const [stageDistribution, byDepartment, offerBreakdown, interviewBreakdown, exportRows] =
    await Promise.all([
      readQuery<{ stage: string; count: number }>(
        `SELECT stage, count(*)::int AS count
         FROM analytics.fact_applications
         WHERE company_id = $1::uuid AND applied_date BETWEEN $2::date AND $3::date
         GROUP BY stage`,
        [companyId, from, to]
      ),
      readQuery<{ department_name: string; applications: number; hires: number }>(
        `SELECT coalesce(d.department_name, 'Unassigned') AS department_name,
                count(*)::int AS applications,
                sum(f.hired_count)::int AS hires
         FROM analytics.fact_applications f
         LEFT JOIN analytics.dim_department d
           ON d.department_id = f.department_id AND d.company_id = f.company_id
         WHERE f.company_id = $1::uuid AND f.applied_date BETWEEN $2::date AND $3::date
         GROUP BY d.department_name
         ORDER BY applications DESC`,
        [companyId, from, to]
      ),
      readQuery<{ offer_status: string; count: number }>(
        `SELECT offer_status, count(*)::int AS count
         FROM analytics.fact_offers
         WHERE company_id = $1::uuid AND created_date BETWEEN $2::date AND $3::date
         GROUP BY offer_status`,
        [companyId, from, to]
      ),
      readQuery<{ status: string; count: number }>(
        `SELECT status, count(*)::int AS count
         FROM analytics.fact_interviews
         WHERE company_id = $1::uuid
           AND (scheduled_date IS NULL OR scheduled_date BETWEEN $2::date AND $3::date)
         GROUP BY status`,
        [companyId, from, to]
      ),
      readQuery<{
        application_code: string;
        candidate_name: string;
        job_title: string;
        stage: string;
        status: string;
        ai_match_score: number | null;
        applied_at: string;
      }>(
        `SELECT application_code, candidate_name, job_title, stage, status,
                ai_match_score, applied_at
         FROM reporting.vw_application_details
         WHERE company_id = $1::uuid
           AND (applied_at AT TIME ZONE 'UTC')::date BETWEEN $2::date AND $3::date
         ORDER BY applied_at DESC
         LIMIT 500`,
        [companyId, from, to]
      ),
    ]);

  return {
    stageDistribution,
    byDepartment,
    offerBreakdown,
    interviewBreakdown,
    exportRows,
  };
}

export async function getDiagnosticsSnapshot(companyId: string) {
  const [events, notifications, applications] = await Promise.all([
    readQuery<WorkflowEventRecord>(
      `SELECT id, company_id, event_key, event_type, entity_type, entity_id, payload,
              status, error_message, attempt_count, created_at, processed_at
       FROM automation.workflow_events
       WHERE company_id = $1::uuid
       ORDER BY created_at DESC
       LIMIT 60`,
      [companyId]
    ),
    readQuery<NotificationDeliveryRecord>(
      `SELECT id, company_id, dedupe_key, status, lease_until, updated_at
       FROM automation.notification_delivery
       WHERE company_id = $1::uuid
       ORDER BY updated_at DESC
       LIMIT 60`,
      [companyId]
    ),
    readQuery<{ id: string; candidate_name: string; stage: string; job_title: string }>(
      `SELECT application_id AS id, candidate_name, stage, job_title
       FROM reporting.vw_application_details
       WHERE company_id = $1::uuid
       ORDER BY applied_at DESC
       LIMIT 50`,
      [companyId]
    ),
  ]);

  // Note: n8n_worker only has INSERT (not SELECT) on automation.audit_logs in 07_staging_security.sql.
  // Probe safely and degrade gracefully if permission denied (42501).
  let auditLogsNote: string | null = null;
  let auditLogs: Array<{
    id: string;
    entity_type: string;
    action: string;
    created_at: string;
  }> = [];
  try {
    auditLogs = await readQuery<{
      id: string;
      entity_type: string;
      action: string;
      created_at: string;
    }>(
      `SELECT id, entity_type, action, created_at
       FROM automation.audit_logs
       WHERE company_id = $1::uuid
       ORDER BY created_at DESC
       LIMIT 30`,
      [companyId]
    );
  } catch {
    auditLogsNote =
      "automation.audit_logs is write-only for n8n_worker (per 07_staging_security.sql); showing workflow_events and notification_delivery.";
  }

  return { events, notifications, applications, auditLogs, auditLogsNote };
}

export async function getDocumentByIdForCompany(
  companyId: string,
  documentId: string
): Promise<CandidateDocumentRecord | null> {
  const rows = await readQuery<CandidateDocumentRecord>(
    `SELECT id, candidate_id, document_type, document_subtype, file_name,
            storage_path, mime_type, file_size, ai_extracted_data, uploaded_by, created_at
     FROM operational.candidate_documents
     WHERE company_id = $1::uuid AND id = $2::uuid
     LIMIT 1`,
    [companyId, documentId]
  );
  return rows[0] || null;
}

export async function globalCompanySearch(companyId: string, term: string) {
  const q = `%${term.trim()}%`;
  const [jobs, candidates, applications] = await Promise.all([
    readQuery<{ id: string; title: string; status: string }>(
      `SELECT id, title, status FROM operational.job_requisitions
       WHERE company_id = $1::uuid AND (title ILIKE $2 OR requisition_code ILIKE $2)
       ORDER BY created_at DESC LIMIT 6`,
      [companyId, q]
    ),
    readQuery<{ id: string; full_name: string; email: string | null }>(
      `SELECT id, full_name, email FROM operational.candidates
       WHERE company_id = $1::uuid AND (full_name ILIKE $2 OR coalesce(email, '') ILIKE $2)
       ORDER BY created_at DESC LIMIT 6`,
      [companyId, q]
    ),
    readQuery<{ application_id: string; candidate_name: string; job_title: string; stage: string }>(
      `SELECT application_id, candidate_name, job_title, stage
       FROM reporting.vw_application_details
       WHERE company_id = $1::uuid
         AND (candidate_name ILIKE $2 OR job_title ILIKE $2 OR application_code ILIKE $2)
       ORDER BY applied_at DESC LIMIT 6`,
      [companyId, q]
    ),
  ]);
  return { jobs, candidates, applications };
}

export async function verifyRecordOwnership(
  companyId: string,
  kind:
    | "department"
    | "requisition"
    | "application"
    | "interview"
    | "offer"
    | "check"
    | "resume",
  recordId: string,
  extraApplicationId?: string
): Promise<boolean> {
  switch (kind) {
    case "department": {
      const rows = await readQuery(
        `SELECT id FROM operational.departments WHERE company_id = $1::uuid AND id = $2::uuid AND is_active = true`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "requisition": {
      const rows = await readQuery(
        `SELECT id FROM operational.job_requisitions WHERE company_id = $1::uuid AND id = $2::uuid`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "application": {
      const rows = await readQuery(
        `SELECT id FROM operational.applications WHERE company_id = $1::uuid AND id = $2::uuid`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "interview": {
      const rows = await readQuery(
        `SELECT id FROM operational.interviews WHERE company_id = $1::uuid AND id = $2::uuid`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "offer": {
      const rows = await readQuery(
        `SELECT id FROM operational.offers WHERE company_id = $1::uuid AND id = $2::uuid`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "check": {
      const rows = await readQuery(
        `SELECT id FROM operational.background_checks WHERE company_id = $1::uuid AND id = $2::uuid`,
        [companyId, recordId]
      );
      return rows.length > 0;
    }
    case "resume": {
      if (!extraApplicationId) return false;
      const rows = await readQuery(
        `SELECT d.id
         FROM operational.candidate_documents d
         JOIN operational.applications a
           ON a.company_id = d.company_id AND a.candidate_id = d.candidate_id
         WHERE a.company_id = $1::uuid AND a.id = $2::uuid
           AND d.id = $3::uuid AND d.document_type = 'resume'`,
        [companyId, extraApplicationId, recordId]
      );
      return rows.length > 0;
    }
  }
}

export async function verifyApproverMemberships(
  companyId: string,
  approverIds: string[],
  creatorUserId: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (approverIds.includes(creatorUserId)) {
    return { ok: false, reason: "SELF_APPROVAL" };
  }
  const rows = await readQuery<{ user_id: string }>(
    `SELECT user_id FROM operational.company_members
     WHERE company_id = $1::uuid AND is_active = true
       AND role IN ('company_admin', 'hr_manager', 'hiring_manager')
       AND user_id = ANY($2::uuid[])`,
    [companyId, approverIds]
  );
  if (rows.length !== new Set(approverIds).size) {
    return { ok: false, reason: "INVALID_APPROVERS" };
  }
  return { ok: true };
}

export async function getOfferDeliveryState(
  companyId: string,
  offerId: string
): Promise<{ offer_status: string; sent_at: string | null } | null> {
  const rows = await readQuery<{ offer_status: string; sent_at: string | null }>(
    `SELECT offer_status, sent_at
       FROM operational.offers
      WHERE company_id = $1::uuid AND id = $2::uuid`,
    [companyId, offerId]
  );
  return rows[0] ?? null;
}

export async function getApplicationDepartmentManager(
  companyId: string,
  applicationId: string
): Promise<{
  requisition_title: string | null;
  department_id: string | null;
  manager_user_id: string | null;
} | null> {
  const rows = await readQuery<{
    requisition_title: string | null;
    department_id: string | null;
    manager_user_id: string | null;
  }>(
    `SELECT r.title AS requisition_title, r.department_id, d.manager_user_id
       FROM operational.applications a
       JOIN operational.job_requisitions r ON r.id = a.requisition_id AND r.company_id = a.company_id
       LEFT JOIN operational.departments d ON d.id = r.department_id AND d.company_id = r.company_id
      WHERE a.company_id = $1::uuid AND a.id = $2::uuid`,
    [companyId, applicationId]
  );
  return rows[0] ?? null;
}

export async function getApplicationScreeningState(
  companyId: string,
  applicationId: string
): Promise<{ stage: string; ai_match_score: number | string | null } | null> {
  const rows = await readQuery<{ stage: string; ai_match_score: number | string | null }>(
    `SELECT stage, ai_match_score
       FROM operational.applications
      WHERE company_id = $1::uuid AND id = $2::uuid`,
    [companyId, applicationId]
  );
  return rows[0] ?? null;
}

export async function getPendingRequisitionApproval(
  companyId: string,
  requisitionId: string,
  userId: string
): Promise<{ approval_id: string; approval_level: number } | null> {
  const rows = await readQuery<{ approval_id: string; approval_level: number }>(
    `SELECT id AS approval_id, approval_level
       FROM operational.requisition_approvals
      WHERE company_id = $1::uuid
        AND requisition_id = $2::uuid
        AND approver_user_id = $3::uuid
        AND status = 'pending'
      ORDER BY approval_level
      LIMIT 1`,
    [companyId, requisitionId, userId]
  );
  return rows[0] ?? null;
}

export async function getActiveInterviewForApplication(
  companyId: string,
  applicationId: string
): Promise<{ interview_id: string; status: string; scheduled_at: string | null } | null> {
  const rows = await readQuery<{
    interview_id: string;
    status: string;
    scheduled_at: string | null;
  }>(
    `SELECT id AS interview_id, status, scheduled_at
       FROM operational.interviews
      WHERE company_id = $1::uuid
        AND application_id = $2::uuid
        AND status IN ('scheduled', 'completed')
      ORDER BY created_at DESC
      LIMIT 1`,
    [companyId, applicationId]
  );
  return rows[0] ?? null;
}
