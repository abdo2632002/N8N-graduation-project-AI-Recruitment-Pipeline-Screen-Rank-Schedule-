export type CompanyRole =
  | "company_admin"
  | "hr_manager"
  | "recruiter"
  | "hiring_manager"
  | "interviewer";

export type ApplicationStage =
  | "applied"
  | "pre_screening"
  | "under_review"
  | "shortlisted"
  | "interview"
  | "offer"
  | "offer_accepted"
  | "background_check"
  | "ready_to_hire"
  | "hired"
  | "rejected"
  | "withdrawn";

export const ACTIVE_PIPELINE_STAGES: ApplicationStage[] = [
  "applied",
  "pre_screening",
  "under_review",
  "shortlisted",
  "interview",
  "offer",
  "offer_accepted",
  "background_check",
  "ready_to_hire",
  "hired",
];

export const TERMINAL_STAGES: ApplicationStage[] = [
  "hired",
  "rejected",
  "withdrawn",
];

export type RequisitionStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "published"
  | "on_hold"
  | "closed"
  | "cancelled";

export type OfferStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "sent"
  | "accepted"
  | "declined"
  | "expired"
  | "cancelled";

export type InterviewStatus =
  | "scheduled"
  | "completed"
  | "cancelled"
  | "rescheduled";

export type BackgroundCheckStatus =
  | "pending"
  | "in_progress"
  | "passed"
  | "failed"
  | "cancelled";

export interface CompanyMembership {
  id: string;
  name: string;
  role: CompanyRole;
  industry: string | null;
  country: string | null;
  subscription_plan: string;
  status: string;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
}

export interface SessionContext {
  user: SessionUser;
  accessToken: string;
  companies: CompanyMembership[];
  activeCompany: CompanyMembership;
}

/** Authenticated session that may not yet have a company (onboarding). */
export interface OnboardingSession {
  user: SessionUser;
  accessToken: string;
  companies: CompanyMembership[];
  activeCompany: CompanyMembership | null;
}

export interface DepartmentRecord {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  manager_user_id: string | null;
  manager_name: string | null;
  is_active: boolean;
}

export interface MemberRecord {
  id: string;
  user_id: string;
  full_name: string | null;
  role: CompanyRole;
  is_active: boolean;
  created_at: string;
}

export interface RequisitionOverview {
  requisition_id: string;
  company_id: string;
  department_id: string | null;
  department_name: string | null;
  requisition_code: string;
  title: string;
  description?: string;
  status: RequisitionStatus;
  headcount: number;
  budget: number | null;
  salary_currency: string | null;
  employment_type?: string;
  work_mode?: string;
  location?: string | null;
  created_by?: string | null;
  approved_by?: string | null;
  created_at: string;
  updated_at: string;
  application_count: number;
  active_count: number;
  hired_count: number;
  posting_count: number;
  published_posting_count: number;
}

export interface RequisitionApprovalRecord {
  id: string;
  requisition_id: string;
  requisition_title?: string;
  requisition_status?: string;
  created_by?: string | null;
  approver_user_id: string | null;
  approver_name?: string | null;
  approval_level: number;
  status: "pending" | "approved" | "rejected" | "cancelled";
  comments: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface JobPostingRecord {
  id: string;
  company_id: string;
  company_name?: string;
  requisition_id: string;
  department_name?: string | null;
  posting_title: string;
  posting_description: string | null;
  channel: string;
  public_url: string | null;
  status: "draft" | "published" | "expired" | "closed";
  employment_type?: string;
  work_mode?: string;
  location?: string | null;
  headcount?: number;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface CandidateRecord {
  candidate_id: string;
  company_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  city: string | null;
  current_job_title: string | null;
  current_company: string | null;
  total_experience: number | null;
  skills: unknown[];
  education: unknown[];
  languages: unknown[];
  source: string | null;
  ai_profile_summary: string | null;
  created_at: string;
  updated_at: string;
  application_count: number;
  active_application_count: number;
  applications: Array<{
    application_id: string;
    requisition_id: string;
    title: string;
    stage: ApplicationStage;
    status: string;
    ai_match_score: number | null;
    applied_at: string;
  }>;
  document_count: number;
  documents: Array<{
    document_id: string;
    document_type: string;
    file_name: string;
    created_at: string;
  }>;
}

export interface ApplicationDetailsRecord {
  application_id: string;
  company_id: string;
  application_code: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email?: string | null;
  candidate_phone?: string | null;
  requisition_id: string;
  job_title: string;
  department_id: string | null;
  stage: ApplicationStage;
  status: string;
  applied_at: string;
  ai_match_score: number | null;
  ai_match_details?: Record<string, unknown> | null;
  decision_status?: "hire" | "reject" | "hold" | "reinterview" | null;
  decision_reason?: string | null;
  decision_at?: string | null;
  assigned_recruiter: string | null;
  updated_at: string;
  interview_count: number;
  offer_count: number;
  latest_offer_status: OfferStatus | null;
  background_check_count: number;
  background_passed_count: number;
  last_stage_changed_at: string | null;
}

export interface StageHistoryRecord {
  id: string;
  application_id: string;
  from_stage: string | null;
  to_stage: string;
  changed_by: string | null;
  changed_by_name?: string | null;
  comments: string | null;
  changed_at: string;
}

export interface CandidateDocumentRecord {
  id: string;
  candidate_id: string;
  document_type: string;
  document_subtype: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  file_size: number | null;
  ai_extracted_data: Record<string, unknown> | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface InterviewRecord {
  id: string;
  company_id: string;
  application_id: string;
  candidate_id?: string;
  candidate_name?: string;
  job_title?: string;
  interview_type: string;
  scheduled_at: string | null;
  duration_minutes: number | null;
  location: string | null;
  meeting_url: string | null;
  calendar_event_id: string | null;
  status: InterviewStatus;
  interviewer_user_id: string | null;
  interviewer_name?: string | null;
  feedback_summary: string | null;
  feedback_submitted?: boolean;
  created_at: string;
}

export interface InterviewFeedbackRecord {
  id: string;
  interview_id: string;
  interviewer_user_id: string;
  interviewer_name?: string | null;
  technical_score: number | null;
  communication_score: number | null;
  problem_solving_score: number | null;
  experience_score: number | null;
  culture_score: number | null;
  overall_score: number | null;
  recommendation: string | null;
  comments: string | null;
  created_at: string;
}

export interface OfferRecord {
  id: string;
  company_id: string;
  application_id: string;
  candidate_id?: string;
  candidate_name?: string;
  requisition_id?: string;
  requisition_budget?: number | null;
  requisition_currency?: string | null;
  offer_version: number;
  job_title: string;
  salary: number;
  currency: string;
  employment_type: string;
  start_date: string | null;
  benefits: string[];
  terms: string | null;
  valid_days: number;
  offer_status: OfferStatus;
  approved_by: string | null;
  approved_by_name?: string | null;
  created_by: string | null;
  created_by_name?: string | null;
  sent_at: string | null;
  responded_at: string | null;
  expires_at: string | null;
  offer_document_path: string | null;
  delivery_failed?: boolean;
  created_at: string;
}

export interface BackgroundCheckRecord {
  id: string;
  company_id: string;
  application_id: string;
  candidate_id?: string;
  candidate_name?: string;
  job_title?: string;
  application_stage?: ApplicationStage;
  check_type: string;
  provider_name: string | null;
  status: BackgroundCheckStatus;
  result_summary: string | null;
  checklist: Array<{ key: string; required?: boolean; status?: string }> | null;
  initiated_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface NotificationDeliveryRecord {
  id: string;
  company_id: string;
  dedupe_key: string;
  status: "sending" | "sent" | "failed";
  lease_until: string | null;
  updated_at: string;
}

export interface WorkflowEventRecord {
  id: string;
  company_id: string;
  event_key: string;
  event_type: string;
  entity_type: string | null;
  entity_id: string | null;
  payload: Record<string, unknown>;
  status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  attempt_count: number;
  created_at: string;
  processed_at: string | null;
}

export interface ReportKPIs {
  total_requisitions: number;
  open_requisitions: number;
  total_candidates: number;
  total_applications: number;
  shortlisted: number;
  interviews_completed: number;
  offers_sent: number;
  offers_accepted: number;
  hires_completed: number;
  time_to_hire_days: number | null;
  offer_acceptance_rate: number | null;
  shortlist_rate: number | null;
  screening_conversion_rate: number | null;
}

export interface WorkflowExecutionResult {
  workflow: string;
  path: string;
  method: "POST";
  httpStatus: number;
  durationMs: number;
  timestamp: string;
  mode: "sync" | "async";
  outcome: "confirmed" | "pending" | "failed";
  body: unknown;
  warning: string | null;
  errorCode?: string;
}
