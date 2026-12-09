-- SmartHire AI | LOCAL ONLY | 01: remaining core tables
-- Run once in local Studio; requires four already-created tables.
BEGIN;
DO $$
DECLARE t text; n integer;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','companies','company_members','departments'] LOOP
    IF to_regclass('operational.'||t) IS NULL THEN RAISE EXCEPTION 'Missing prerequisite table: %',t; END IF;
  END LOOP;
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname IN ('operational','automation');
  IF n <> 4 THEN RAISE EXCEPTION 'Expected exactly 4 existing project tables, found %; do not rerun',n; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='operational.departments'::regclass AND conname='departments_manager_membership_fkey') THEN
    RAISE EXCEPTION 'Expected departments membership FK from previous step';
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS reporting;
CREATE SCHEMA IF NOT EXISTS analytics;
REVOKE ALL ON SCHEMA operational, automation, reporting, analytics FROM PUBLIC, anon, authenticated, service_role;
-- job_requisitions
CREATE TABLE operational.job_requisitions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  department_id uuid,
  requisition_code text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  headcount integer NOT NULL DEFAULT 1 CHECK (headcount > 0),
  employment_type text NOT NULL DEFAULT 'full_time'::text CHECK (employment_type = ANY (ARRAY['full_time'::text, 'part_time'::text, 'contract'::text, 'temporary'::text, 'internship'::text])),
  work_mode text NOT NULL DEFAULT 'onsite'::text CHECK (work_mode = ANY (ARRAY['onsite'::text, 'remote'::text, 'hybrid'::text])),
  location text,
  experience_min numeric,
  experience_max numeric,
  salary_min numeric,
  salary_max numeric,
  salary_currency text DEFAULT 'EGP'::text,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'rejected'::text, 'published'::text, 'on_hold'::text, 'closed'::text, 'cancelled'::text])),
  created_by uuid,
  approved_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT job_requisitions_pkey PRIMARY KEY (id),
  CONSTRAINT job_requisitions_company_id_requisition_code_key UNIQUE (company_id, requisition_code),
  CONSTRAINT job_requisitions_id_company_id_key UNIQUE (id, company_id),
  CONSTRAINT job_requisitions_company_id_fkey FOREIGN KEY (company_id)
    REFERENCES operational.companies (id) ON DELETE CASCADE,
  CONSTRAINT job_requisitions_created_by_fkey FOREIGN KEY (company_id, created_by)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT job_requisitions_approved_by_fkey FOREIGN KEY (company_id, approved_by)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT job_requisitions_department_id_company_id_fkey FOREIGN KEY (department_id, company_id)
    REFERENCES operational.departments (id, company_id)
);

-- requisition_approvals
CREATE TABLE operational.requisition_approvals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  requisition_id uuid NOT NULL,
  approver_user_id uuid,
  approval_level integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])),
  comments text,
  decided_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT requisition_approvals_pkey PRIMARY KEY (id),
  CONSTRAINT requisition_approvals_approver_user_id_fkey FOREIGN KEY (company_id, approver_user_id)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT requisition_approvals_requisition_id_company_id_fkey FOREIGN KEY (requisition_id, company_id)
    REFERENCES operational.job_requisitions (id, company_id) ON DELETE CASCADE
);

-- job_postings
CREATE TABLE operational.job_postings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  requisition_id uuid NOT NULL,
  posting_title text NOT NULL,
  posting_description text,
  channel text NOT NULL DEFAULT 'career_site'::text CHECK (channel = ANY (ARRAY['career_site'::text, 'internal'::text, 'external'::text, 'job_board'::text])),
  public_url text,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'expired'::text, 'closed'::text])),
  published_at timestamp with time zone,
  expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT job_postings_pkey PRIMARY KEY (id),
  CONSTRAINT job_postings_id_company_id_key UNIQUE (id, company_id),
  CONSTRAINT job_postings_requisition_id_company_id_fkey FOREIGN KEY (requisition_id, company_id)
    REFERENCES operational.job_requisitions (id, company_id) ON DELETE CASCADE
);

-- candidates
CREATE TABLE operational.candidates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  full_name text NOT NULL,
  email text,
  phone text,
  country text,
  city text,
  address text,
  linkedin_url text,
  portfolio_url text,
  current_job_title text,
  current_company text,
  total_experience numeric,
  skills jsonb NOT NULL DEFAULT '[]'::jsonb,
  education jsonb NOT NULL DEFAULT '[]'::jsonb,
  languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  source text DEFAULT 'direct'::text CHECK (source = ANY (ARRAY['direct'::text, 'career_site'::text, 'referral'::text, 'linkedin'::text, 'job_board'::text, 'other'::text])),
  ai_profile_summary text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT candidates_pkey PRIMARY KEY (id),
  CONSTRAINT candidates_id_company_id_key UNIQUE (id, company_id),
  CONSTRAINT candidates_company_id_fkey FOREIGN KEY (company_id)
    REFERENCES operational.companies (id) ON DELETE CASCADE
);

-- candidate_documents
CREATE TABLE operational.candidate_documents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  candidate_id uuid NOT NULL,
  document_type text NOT NULL CHECK (document_type = ANY (ARRAY['resume'::text, 'cover_letter'::text, 'certificate'::text, 'identity'::text, 'other'::text])),
  file_name text NOT NULL,
  storage_path text NOT NULL,
  mime_type text,
  file_size bigint,
  extracted_text text,
  ai_extracted_data jsonb DEFAULT '{}'::jsonb,
  uploaded_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT candidate_documents_pkey PRIMARY KEY (id),
  CONSTRAINT candidate_documents_uploaded_by_fkey FOREIGN KEY (company_id, uploaded_by)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT candidate_documents_candidate_id_company_id_fkey FOREIGN KEY (candidate_id, company_id)
    REFERENCES operational.candidates (id, company_id) ON DELETE CASCADE
);

-- applications
CREATE TABLE operational.applications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  candidate_id uuid NOT NULL,
  requisition_id uuid NOT NULL,
  application_code text NOT NULL,
  stage text NOT NULL DEFAULT 'applied'::text CHECK (stage = ANY (ARRAY['applied'::text, 'pre_screening'::text, 'under_review'::text, 'shortlisted'::text, 'interview'::text, 'offer'::text, 'offer_accepted'::text, 'background_check'::text, 'ready_to_hire'::text, 'hired'::text, 'rejected'::text, 'withdrawn'::text])),
  status text NOT NULL DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active'::text, 'rejected'::text, 'withdrawn'::text, 'hired'::text])),
  applied_at timestamp with time zone NOT NULL DEFAULT now(),
  ai_match_score numeric CHECK (ai_match_score >= 0::numeric AND ai_match_score <= 100::numeric),
  ai_match_details jsonb DEFAULT '{}'::jsonb,
  assigned_recruiter uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT applications_pkey PRIMARY KEY (id),
  CONSTRAINT applications_company_id_application_code_key UNIQUE (company_id, application_code),
  CONSTRAINT applications_company_id_candidate_id_requisition_id_key UNIQUE (company_id, candidate_id, requisition_id),
  CONSTRAINT applications_id_company_id_key UNIQUE (id, company_id),
  CONSTRAINT applications_assigned_recruiter_fkey FOREIGN KEY (company_id, assigned_recruiter)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT applications_candidate_id_company_id_fkey FOREIGN KEY (candidate_id, company_id)
    REFERENCES operational.candidates (id, company_id),
  CONSTRAINT applications_requisition_id_company_id_fkey FOREIGN KEY (requisition_id, company_id)
    REFERENCES operational.job_requisitions (id, company_id)
);

-- application_stage_history
CREATE TABLE operational.application_stage_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  application_id uuid NOT NULL,
  from_stage text,
  to_stage text NOT NULL,
  changed_by uuid,
  comments text,
  changed_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT application_stage_history_pkey PRIMARY KEY (id),
  CONSTRAINT application_stage_history_changed_by_fkey FOREIGN KEY (changed_by)
    REFERENCES auth.users (id),
  CONSTRAINT application_stage_history_application_id_company_id_fkey FOREIGN KEY (application_id, company_id)
    REFERENCES operational.applications (id, company_id) ON DELETE CASCADE
);

-- interviews
CREATE TABLE operational.interviews (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  application_id uuid NOT NULL,
  interview_type text NOT NULL DEFAULT 'technical'::text CHECK (interview_type = ANY (ARRAY['phone'::text, 'technical'::text, 'hr'::text, 'manager'::text, 'panel'::text, 'final'::text])),
  scheduled_at timestamp with time zone,
  duration_minutes integer DEFAULT 60,
  location text,
  meeting_url text,
  status text NOT NULL DEFAULT 'scheduled'::text CHECK (status = ANY (ARRAY['scheduled'::text, 'completed'::text, 'cancelled'::text, 'rescheduled'::text])),
  interviewer_user_id uuid,
  feedback_summary text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT interviews_pkey PRIMARY KEY (id),
  CONSTRAINT uq_interviews_id_company UNIQUE (id, company_id),
  CONSTRAINT interviews_interviewer_user_id_fkey FOREIGN KEY (company_id, interviewer_user_id)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT interviews_application_id_company_id_fkey FOREIGN KEY (application_id, company_id)
    REFERENCES operational.applications (id, company_id) ON DELETE CASCADE
);

-- interview_feedback
CREATE TABLE operational.interview_feedback (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  interview_id uuid NOT NULL,
  interviewer_user_id uuid NOT NULL,
  technical_score integer CHECK (technical_score >= 1 AND technical_score <= 5),
  communication_score integer CHECK (communication_score >= 1 AND communication_score <= 5),
  experience_score integer CHECK (experience_score >= 1 AND experience_score <= 5),
  overall_score integer CHECK (overall_score >= 1 AND overall_score <= 5),
  recommendation text CHECK (recommendation = ANY (ARRAY['strong_yes'::text, 'yes'::text, 'neutral'::text, 'no'::text, 'strong_no'::text])),
  comments text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT interview_feedback_pkey PRIMARY KEY (id),
  CONSTRAINT interview_feedback_interview_id_interviewer_user_id_key UNIQUE (interview_id, interviewer_user_id),
  CONSTRAINT interview_feedback_interviewer_user_id_fkey FOREIGN KEY (company_id, interviewer_user_id)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT fk_feedback_interview_company FOREIGN KEY (interview_id, company_id)
    REFERENCES operational.interviews (id, company_id) ON DELETE CASCADE
);

-- offers
CREATE TABLE operational.offers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  application_id uuid NOT NULL,
  offer_version integer NOT NULL DEFAULT 1,
  job_title text NOT NULL,
  salary numeric NOT NULL,
  currency text NOT NULL DEFAULT 'EGP'::text,
  employment_type text NOT NULL DEFAULT 'full_time'::text,
  start_date date,
  offer_status text NOT NULL DEFAULT 'draft'::text CHECK (offer_status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'sent'::text, 'accepted'::text, 'declined'::text, 'expired'::text, 'cancelled'::text])),
  approved_by uuid,
  sent_at timestamp with time zone,
  responded_at timestamp with time zone,
  expires_at timestamp with time zone,
  offer_document_path text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT offers_pkey PRIMARY KEY (id),
  CONSTRAINT offers_application_id_offer_version_key UNIQUE (application_id, offer_version),
  CONSTRAINT offers_approved_by_fkey FOREIGN KEY (company_id, approved_by)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT offers_created_by_fkey FOREIGN KEY (company_id, created_by)
    REFERENCES operational.company_members (company_id, user_id),
  CONSTRAINT offers_application_id_company_id_fkey FOREIGN KEY (application_id, company_id)
    REFERENCES operational.applications (id, company_id) ON DELETE CASCADE
);

-- background_checks
CREATE TABLE operational.background_checks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  application_id uuid NOT NULL,
  check_type text NOT NULL CHECK (check_type = ANY (ARRAY['identity'::text, 'employment'::text, 'education'::text, 'references'::text, 'criminal'::text, 'other'::text])),
  provider_name text,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'in_progress'::text, 'passed'::text, 'failed'::text, 'cancelled'::text])),
  result_summary text,
  initiated_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT background_checks_pkey PRIMARY KEY (id),
  CONSTRAINT background_checks_application_id_company_id_fkey FOREIGN KEY (application_id, company_id)
    REFERENCES operational.applications (id, company_id) ON DELETE CASCADE
);

-- audit_logs
CREATE TABLE automation.audit_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  actor_user_id uuid,
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  ip_address inet,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_pkey PRIMARY KEY (id),
  CONSTRAINT audit_logs_company_id_fkey FOREIGN KEY (company_id)
    REFERENCES operational.companies (id) ON DELETE CASCADE,
  CONSTRAINT audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id)
    REFERENCES auth.users (id)
);

-- workflow_events
CREATE TABLE automation.workflow_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  event_key text NOT NULL,
  event_type text NOT NULL,
  entity_type text,
  entity_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text])),
  error_message text,
  processed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT workflow_events_pkey PRIMARY KEY (id),
  CONSTRAINT workflow_events_company_id_event_key_key UNIQUE (company_id, event_key),
  CONSTRAINT workflow_events_company_id_fkey FOREIGN KEY (company_id)
    REFERENCES operational.companies (id) ON DELETE CASCADE
);


-- Explicit domain checks, not a complete business state machine.
ALTER TABLE operational.job_requisitions
 ADD CONSTRAINT requisition_experience_range CHECK (experience_min >= 0 AND experience_max >= 0 AND experience_min <= experience_max),
 ADD CONSTRAINT requisition_salary_range CHECK (salary_min >= 0 AND salary_max >= 0 AND salary_min <= salary_max),
 ADD CONSTRAINT requisition_requirements_object CHECK (jsonb_typeof(requirements)='object');
ALTER TABLE operational.requisition_approvals ADD CONSTRAINT approval_level_positive CHECK (approval_level > 0);
ALTER TABLE operational.job_postings ADD CONSTRAINT posting_dates_order CHECK (expires_at >= published_at);
ALTER TABLE operational.candidates ADD CONSTRAINT candidate_experience_nonnegative CHECK (total_experience >= 0),
 ADD CONSTRAINT candidate_json_arrays CHECK (jsonb_typeof(skills)='array' AND jsonb_typeof(education)='array' AND jsonb_typeof(languages)='array');
ALTER TABLE operational.candidate_documents ADD CONSTRAINT document_size_nonnegative CHECK (file_size >= 0);
ALTER TABLE operational.interviews ADD CONSTRAINT interview_duration_positive CHECK (duration_minutes > 0);
ALTER TABLE operational.offers ADD CONSTRAINT offer_salary_nonnegative CHECK (salary >= 0), ADD CONSTRAINT offer_version_positive CHECK (offer_version > 0);
ALTER TABLE operational.background_checks ADD CONSTRAINT background_dates_order CHECK (completed_at >= initiated_at);
-- Outbox delivery metadata. Pending events become claimable; expired leases can be reclaimed.
ALTER TABLE automation.workflow_events
 ADD COLUMN attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
 ADD COLUMN max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
 ADD COLUMN available_at timestamptz NOT NULL DEFAULT now(),
 ADD COLUMN lease_until timestamptz,
 ADD COLUMN lease_token uuid,
 ADD CONSTRAINT workflow_lease_consistency CHECK ((status='processing' AND lease_until IS NOT NULL AND lease_token IS NOT NULL) OR (status<>'processing' AND lease_until IS NULL AND lease_token IS NULL));
CREATE INDEX idx_event_ready ON automation.workflow_events (available_at, created_at) WHERE status='pending';
CREATE INDEX idx_event_expired ON automation.workflow_events (lease_until) WHERE status='processing';
CREATE UNIQUE INDEX uq_candidate_company_email ON operational.candidates (company_id, lower(email)) WHERE email IS NOT NULL;
CREATE INDEX idx_application_history ON operational.application_stage_history (application_id, changed_at);
CREATE INDEX idx_applications_company_stage ON operational.applications (company_id, stage);
CREATE INDEX idx_applications_requisition ON operational.applications (company_id, requisition_id);
CREATE INDEX idx_audit_logs_company ON automation.audit_logs (company_id, created_at);
CREATE INDEX idx_candidates_name ON operational.candidates (company_id, full_name);
CREATE INDEX idx_interviews_schedule ON operational.interviews (company_id, scheduled_at);
CREATE INDEX idx_interviews_application ON operational.interviews (application_id, company_id);
CREATE INDEX idx_job_postings_status ON operational.job_postings (company_id, status);
CREATE INDEX idx_job_postings_requisition ON operational.job_postings (requisition_id, company_id);
CREATE INDEX idx_offers_status ON operational.offers (company_id, offer_status);
CREATE INDEX idx_requisitions_company_status ON operational.job_requisitions (company_id, status);
CREATE INDEX idx_requisitions_department ON operational.job_requisitions (company_id, department_id);
CREATE INDEX idx_workflow_events_status ON automation.workflow_events (company_id, status, created_at);
CREATE INDEX idx_candidate_documents_candidate ON operational.candidate_documents (candidate_id, company_id);
CREATE INDEX idx_approvals_requisition ON operational.requisition_approvals (requisition_id, company_id);
CREATE INDEX idx_background_checks_application ON operational.background_checks (application_id, company_id);

-- Enable row-level security; no permissive policies until the security stage.
ALTER TABLE operational.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.job_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.requisition_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.job_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.candidate_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.application_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.interview_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational.background_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation.workflow_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA operational, automation FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
