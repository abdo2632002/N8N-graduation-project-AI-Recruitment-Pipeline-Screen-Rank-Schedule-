-- SmartHire AI | LOCAL ONLY | 03: read models (PostgreSQL 15+)
-- Views, not replicated tables or a cache. No grants or exposed schemas.
BEGIN;
CREATE VIEW reporting.vw_candidate_360 WITH (security_invoker=true) AS
SELECT c.id AS candidate_id,c.company_id,c.full_name,c.email,c.phone,c.country,c.city,
 c.current_job_title,c.current_company,c.total_experience,c.skills,c.education,c.languages,c.source,c.ai_profile_summary,c.created_at,c.updated_at,
 coalesce(a.application_count,0) AS application_count,coalesce(a.active_count,0) AS active_application_count,
 coalesce(a.applications,'[]'::jsonb) AS applications,
 coalesce(d.document_count,0) AS document_count,coalesce(d.documents,'[]'::jsonb) AS documents
FROM operational.candidates c
LEFT JOIN LATERAL (
 SELECT count(*) AS application_count,count(*) FILTER(WHERE x.status='active') AS active_count,
 jsonb_agg(jsonb_build_object('application_id',x.id,'requisition_id',x.requisition_id,'title',r.title,'stage',x.stage,'status',x.status,'ai_match_score',x.ai_match_score,'applied_at',x.applied_at) ORDER BY x.applied_at DESC,x.id) AS applications
 FROM operational.applications x JOIN operational.job_requisitions r ON (r.id,r.company_id)=(x.requisition_id,x.company_id)
 WHERE (x.candidate_id,x.company_id)=(c.id,c.company_id)
) a ON true
LEFT JOIN LATERAL (
 SELECT count(*) AS document_count,jsonb_agg(jsonb_build_object('document_id',d.id,'document_type',d.document_type,'file_name',d.file_name,'created_at',d.created_at) ORDER BY d.created_at DESC,d.id) AS documents
 FROM operational.candidate_documents d WHERE (d.candidate_id,d.company_id)=(c.id,c.company_id)
) d ON true;

CREATE VIEW reporting.vw_application_details WITH (security_invoker=true) AS
SELECT a.id AS application_id,a.company_id,a.application_code,a.candidate_id,c.full_name AS candidate_name,
 a.requisition_id,r.title AS job_title,r.department_id,a.stage,a.status,a.applied_at,a.ai_match_score,a.assigned_recruiter,a.updated_at,
 coalesce(i.interview_count,0) AS interview_count,coalesce(o.offer_count,0) AS offer_count,
 o.latest_offer_status,coalesce(b.check_count,0) AS background_check_count,coalesce(b.passed_count,0) AS background_passed_count,
 h.last_stage_changed_at
FROM operational.applications a
JOIN operational.candidates c ON (c.id,c.company_id)=(a.candidate_id,a.company_id)
JOIN operational.job_requisitions r ON (r.id,r.company_id)=(a.requisition_id,a.company_id)
LEFT JOIN LATERAL (SELECT count(*) AS interview_count FROM operational.interviews i WHERE (i.application_id,i.company_id)=(a.id,a.company_id)) i ON true
LEFT JOIN LATERAL (SELECT count(*) AS offer_count,(array_agg(o.offer_status ORDER BY o.offer_version DESC,o.id))[1] AS latest_offer_status FROM operational.offers o WHERE (o.application_id,o.company_id)=(a.id,a.company_id)) o ON true
LEFT JOIN LATERAL (SELECT count(*) AS check_count,count(*) FILTER(WHERE b.status='passed') AS passed_count FROM operational.background_checks b WHERE (b.application_id,b.company_id)=(a.id,a.company_id)) b ON true
LEFT JOIN LATERAL (SELECT max(h.changed_at) AS last_stage_changed_at FROM operational.application_stage_history h WHERE (h.application_id,h.company_id)=(a.id,a.company_id)) h ON true;

CREATE VIEW reporting.vw_job_overview WITH (security_invoker=true) AS
SELECT r.id AS requisition_id,r.company_id,r.department_id,d.name AS department_name,r.requisition_code,r.title,r.status,r.headcount,r.created_at,r.updated_at,
 coalesce(a.application_count,0) AS application_count,coalesce(a.active_count,0) AS active_count,coalesce(a.hired_count,0) AS hired_count,
 coalesce(p.posting_count,0) AS posting_count,coalesce(p.published_count,0) AS published_posting_count
FROM operational.job_requisitions r LEFT JOIN operational.departments d ON (d.id,d.company_id)=(r.department_id,r.company_id)
LEFT JOIN LATERAL (SELECT count(*) AS application_count,count(*) FILTER(WHERE a.status='active') AS active_count,count(*) FILTER(WHERE a.status='hired') AS hired_count FROM operational.applications a WHERE (a.requisition_id,a.company_id)=(r.id,r.company_id)) a ON true
LEFT JOIN LATERAL (SELECT count(*) AS posting_count,count(*) FILTER(WHERE p.status='published') AS published_count FROM operational.job_postings p WHERE (p.requisition_id,p.company_id)=(r.id,r.company_id)) p ON true;

CREATE VIEW reporting.vw_company_overview WITH (security_invoker=true) AS
SELECT c.id AS company_id,c.name,c.industry,c.country,c.status,c.subscription_plan,
 (SELECT count(*) FROM operational.company_members m WHERE m.company_id=c.id AND m.is_active) AS active_members,
 (SELECT count(*) FROM operational.departments d WHERE d.company_id=c.id AND d.is_active) AS active_departments,
 (SELECT count(*) FROM operational.job_requisitions r WHERE r.company_id=c.id) AS requisition_count,
 (SELECT count(*) FROM operational.applications a WHERE a.company_id=c.id) AS application_count
FROM operational.companies c;

-- Initial BI model: all facts have explicit grain. Current-state dimensions, not SCD history.
CREATE VIEW analytics.dim_company WITH (security_invoker=true) AS
SELECT id AS company_id,name AS company_name,industry,country,city,company_size,status,subscription_plan FROM operational.companies;
CREATE VIEW analytics.dim_department WITH (security_invoker=true) AS
SELECT id AS department_id,company_id,name AS department_name,is_active FROM operational.departments;
CREATE VIEW analytics.dim_requisition WITH (security_invoker=true) AS
SELECT id AS requisition_id,company_id,department_id,requisition_code,title,employment_type,work_mode,status,headcount,(created_at AT TIME ZONE 'UTC')::date AS created_date FROM operational.job_requisitions;
CREATE VIEW analytics.dim_candidate WITH (security_invoker=true) AS
SELECT id AS candidate_id,company_id,country,source,total_experience,(created_at AT TIME ZONE 'UTC')::date AS created_date FROM operational.candidates;
-- UTC dates; time zone and date range to be agreed before BI production.
CREATE VIEW analytics.dim_date WITH (security_invoker=true) AS
SELECT d::date AS date_key,extract(year FROM d)::integer AS year_number,extract(quarter FROM d)::integer AS quarter_number,
 extract(month FROM d)::integer AS month_number,extract(isodow FROM d)::integer AS iso_weekday
FROM generate_series(timestamp '2020-01-01',timestamp '2040-12-31',interval '1 day') AS g(d);
-- Grain: one row per application, current stage.
CREATE VIEW analytics.fact_applications WITH (security_invoker=true) AS
SELECT a.id AS application_id,a.company_id,a.candidate_id,a.requisition_id,r.department_id,
 (a.applied_at AT TIME ZONE 'UTC')::date AS applied_date,a.stage,a.status,a.ai_match_score,
 1 AS application_count,(a.status='hired')::integer AS hired_count,(a.status='rejected')::integer AS rejected_count,(a.status='active')::integer AS active_count
FROM operational.applications a JOIN operational.job_requisitions r ON (r.id,r.company_id)=(a.requisition_id,a.company_id);
-- Grain: one row per stage transition; duration can be derived with window functions later.
CREATE VIEW analytics.fact_stage_transitions WITH (security_invoker=true) AS
SELECT h.id AS transition_id,h.company_id,h.application_id,a.candidate_id,a.requisition_id,h.from_stage,h.to_stage,h.changed_at,
 (h.changed_at AT TIME ZONE 'UTC')::date AS changed_date,1 AS transition_count
FROM operational.application_stage_history h JOIN operational.applications a ON (a.id,a.company_id)=(h.application_id,h.company_id);
-- Grain: one interview.
CREATE VIEW analytics.fact_interviews WITH (security_invoker=true) AS
SELECT i.id AS interview_id,i.company_id,i.application_id,a.candidate_id,a.requisition_id,i.interview_type,i.status,i.duration_minutes,
 (i.scheduled_at AT TIME ZONE 'UTC')::date AS scheduled_date,1 AS interview_count,(i.status='completed')::integer AS completed_count
FROM operational.interviews i JOIN operational.applications a ON (a.id,a.company_id)=(i.application_id,i.company_id);
-- Grain: one offer version, not one application. Count distinct applications if needed.
CREATE VIEW analytics.fact_offers WITH (security_invoker=true) AS
SELECT o.id AS offer_id,o.company_id,o.application_id,a.candidate_id,a.requisition_id,o.offer_version,o.offer_status,o.currency,
 (o.created_at AT TIME ZONE 'UTC')::date AS created_date,1 AS offer_count,(o.offer_status='accepted')::integer AS accepted_count
FROM operational.offers o JOIN operational.applications a ON (a.id,a.company_id)=(o.application_id,o.company_id);
-- Grain: one posting per channel record, no implied attribution of applications.
CREATE VIEW analytics.fact_job_postings WITH (security_invoker=true) AS
SELECT p.id AS posting_id,p.company_id,p.requisition_id,p.channel,p.status,(p.published_at AT TIME ZONE 'UTC')::date AS published_date,1 AS posting_count
FROM operational.job_postings p;
REVOKE ALL ON ALL TABLES IN SCHEMA reporting, analytics FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
