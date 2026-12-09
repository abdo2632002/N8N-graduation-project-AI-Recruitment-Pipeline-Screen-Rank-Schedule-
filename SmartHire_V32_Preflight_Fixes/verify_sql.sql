-- SmartHire V3.2: analyze SQL syntax and object references only; no execution of business statements.

BEGIN;

-- WF-01 / A Create

PREPARE sh_audit_1 AS select operational.fn_create_requisition($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::int,$7::numeric,$8::jsonb) as r;

-- WF-01 / B Decide

PREPARE sh_audit_2 AS select operational.fn_decide_requisition($1::uuid,$2::uuid,$3::uuid,$4,$5) as r;

-- WF-02 / A Register

PREPARE sh_audit_3 AS select operational.fn_register_application($1::uuid,$2,$3,$4,$5,$6::boolean) as r;

-- WF-02 / A Attach Document

PREPARE sh_audit_4 AS select operational.fn_attach_document($1::uuid,$2::uuid,'resume',$3) as r;

-- WF-02 / A Log Upload Failure

PREPARE sh_audit_5 AS select automation.fn_log_event($1::uuid,'cv.upload_failed','application',$2::uuid,'{}'::jsonb,null) as ok;

-- WF-02 / A Check Existing CV

PREPARE sh_audit_6 AS select $1::jsonb || jsonb_build_object('document_id', (select d.id from operational.candidate_documents d where d.company_id=$2::uuid and d.candidate_id=$3::uuid and d.document_type='resume' and d.storage_path in ($2::text||'/'||$3::text||'/'||$4::text||'.pdf',$2::text||'/'||$3::text||'/'||$4::text||'.docx') order by d.created_at desc limit 1)) as r;

-- WF-03 / Context

PREPARE sh_audit_7 AS select a.id as application_id, a.company_id, d.storage_path, r.title, r.description
from operational.applications a
join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
join operational.candidate_documents d on d.candidate_id = a.candidate_id and d.company_id = a.company_id
where a.id = $1::uuid and a.company_id = $2::uuid and d.id = $3::uuid and d.document_type = 'resume';

-- WF-03 / Save Screening

PREPARE sh_audit_8 AS select operational.fn_save_screening($1::uuid,$2::uuid,$3::numeric,$4::jsonb) as r;

-- WF-03 / Get Requisition

PREPARE sh_audit_9 AS select requisition_id from operational.applications where id = $1::uuid and company_id = $2::uuid;

-- WF-03 / Save Parsed Document

PREPARE sh_audit_10 AS update operational.candidate_documents d set ai_extracted_data=$4::jsonb where d.company_id=$1::uuid and d.id=$3::uuid and d.document_type='resume' and exists (select 1 from operational.applications a where a.company_id=d.company_id and a.candidate_id=d.candidate_id and a.id=$2::uuid) returning id as document_id;

-- WF-04 / A Ranked List

PREPARE sh_audit_11 AS select a.id as application_id, a.candidate_id, c.full_name, a.ai_match_score as screening_score,
  a.ai_match_details ->> 'band' as band, a.ai_match_details -> 'strengths' as strengths, a.ai_match_details -> 'concerns' as concerns,
  r.headcount, row_number() over (order by a.ai_match_score desc nulls last, a.id) as rank
from operational.applications a
join operational.candidates c on c.id = a.candidate_id and c.company_id = a.company_id
join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
where a.company_id = $1::uuid and a.requisition_id = $2::uuid and a.stage = 'under_review'
order by a.ai_match_score desc nulls last;

-- WF-04 / B Assert Role

PREPARE sh_audit_12 AS select operational.fn_assert_member($1::uuid, $2::uuid, 'recruiting') as ok;

-- WF-04 / B Ranked List

PREPARE sh_audit_13 AS select a.id as application_id, a.candidate_id, c.full_name, a.ai_match_score as screening_score,
  a.ai_match_details ->> 'band' as band, a.ai_match_details -> 'strengths' as strengths, a.ai_match_details -> 'concerns' as concerns,
  r.headcount, row_number() over (order by a.ai_match_score desc nulls last, a.id) as rank
from operational.applications a
join operational.candidates c on c.id = a.candidate_id and c.company_id = a.company_id
join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
where a.company_id = $1::uuid and a.requisition_id = $2::uuid and a.stage = 'under_review'
order by a.ai_match_score desc nulls last;

-- WF-04 / C Review

PREPARE sh_audit_14 AS select operational.fn_review_shortlist($1::uuid,$2::uuid,$3,$4::uuid,$5) as r;

-- WF-05 / Context

PREPARE sh_audit_15 AS select a.id as application_id, a.candidate_id, c.full_name, c.email as candidate_email, r.title,
  d.manager_user_id as interviewer_id, operational.fn_user_email(a.company_id,d.manager_user_id) as interviewer_email
from operational.applications a
join operational.candidates c on c.id = a.candidate_id and c.company_id = a.company_id
join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
left join operational.departments d on d.id = r.department_id and d.company_id = r.company_id
where a.id = $1::uuid and a.company_id = $2::uuid;

-- WF-05 / DB Busy Slots

PREPARE sh_audit_16 AS select scheduled_at, duration_minutes from operational.interviews
where company_id = $1::uuid and interviewer_user_id = $2::uuid and status in ('scheduled','rescheduled')
  and scheduled_at between now() and now() + interval '14 days';

-- WF-05 / Save Interview

PREPARE sh_audit_17 AS select operational.fn_schedule_interview($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,'video',$5,$6,null) as r;

-- WF-05 / B Manage

PREPARE sh_audit_18 AS select operational.fn_manage_interview($1::uuid,$2::uuid,$3,$4::timestamptz,$5::uuid,$6) as r;

-- WF-06 / S Auto Complete Interviews

PREPARE sh_audit_19 AS select * from operational.fn_auto_complete_interviews();

-- WF-06 / A Get Interview

PREPARE sh_audit_20 AS select company_id, id as interview_id, interviewer_user_id, application_id from operational.interviews where id = $1::uuid and company_id = $2::uuid;

-- WF-06 / B Submit Feedback

PREPARE sh_audit_21 AS select operational.fn_submit_feedback($1::uuid,$2::uuid,$3::uuid,$4::int,$5::int,$6::int,$7::int,$8::int,$9,$10) as r;

-- WF-07 / A Gather Feedback

PREPARE sh_audit_22 AS select jsonb_build_object(
  'job', r.title,
  'screening_score', a.ai_match_score,
  'aggregate', operational.fn_aggregate_feedback($1::uuid, a.id),
  'feedback', coalesce((select jsonb_agg(jsonb_build_object('technical', f.technical_score, 'communication', f.communication_score,
      'problem_solving', f.problem_solving_score, 'experience_fit', f.experience_score, 'culture_fit', f.culture_score,
      'overall', f.overall_score, 'recommendation', case f.recommendation when 'strong_yes' then 'strong_hire' when 'yes' then 'hire' when 'neutral' then 'hold' when 'no' then 'no_hire' when 'strong_no' then 'no_hire' else f.recommendation end, 'comments', left(coalesce(f.comments, ''), 1500)))
    from operational.interview_feedback f join operational.interviews i on i.id = f.interview_id and i.company_id = $1::uuid
    where i.application_id = a.id and f.company_id = i.company_id), '[]'::jsonb)) as d
from operational.applications a join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
where a.id = $2::uuid and a.company_id = $1::uuid;

-- WF-07 / A Log AI Suggestion

PREPARE sh_audit_23 AS select automation.fn_log_event($1::uuid,'decision.ai_suggestion','application',$2::uuid,$3::jsonb,null) as ok;

-- WF-07 / B Decide

PREPARE sh_audit_24 AS select operational.fn_decide_candidate($1::uuid,$2::uuid,$3,$4::uuid,$5) as r;

-- WF-08 / A Context

PREPARE sh_audit_25 AS select r.title, coalesce(r.budget,r.salary_max) as budget, cd.full_name from operational.applications a
join operational.job_requisitions r on r.id = a.requisition_id and r.company_id = a.company_id
join operational.candidates cd on cd.id = a.candidate_id and cd.company_id = a.company_id
where a.id = $1::uuid and a.company_id = $2::uuid;

-- WF-08 / B Create Offer

PREPARE sh_audit_26 AS select operational.fn_create_offer($1::uuid,$2::uuid,$3::uuid,$4,$5::numeric,$6,$7::jsonb,$8::date,$9::int,$10) as r;

-- WF-08 / C Decide Offer

PREPARE sh_audit_27 AS select operational.fn_decide_offer($1::uuid,$2::uuid,$3::uuid,$4,$5) as r;

-- WF-09 / A Context

PREPARE sh_audit_28 AS select o.id as offer_id, o.company_id, o.job_title as title, o.salary, o.currency, o.benefits, o.start_date, o.valid_days, o.terms,
  cd.id as candidate_id, cd.full_name, cd.email, co.name as company_name
from operational.offers o
join operational.applications a on a.id = o.application_id and a.company_id = o.company_id
join operational.candidates cd on cd.id = a.candidate_id and cd.company_id = a.company_id
join operational.companies co on co.id = o.company_id
where o.id = $1::uuid and o.company_id = $2::uuid and o.offer_status = 'approved';

-- WF-09 / A Mark Sent

PREPARE sh_audit_29 AS select operational.fn_mark_offer_sent($1::uuid,$2::uuid,$3) as r;

-- WF-09 / B Offer Response

PREPARE sh_audit_30 AS select operational.fn_offer_response($1,$2) as r;

-- WF-09 / S Expire Offers

PREPARE sh_audit_31 AS select * from operational.fn_expire_offers();

-- WF-09 / A Log Delivery Failure

PREPARE sh_audit_32 AS select automation.fn_log_event($1::uuid,'offer.delivery_failed','offers',$2::uuid,'{}'::jsonb,null) as ok;

-- WF-10 / A Start Check

PREPARE sh_audit_33 AS select operational.fn_start_background_check($1::uuid,$2::uuid,$3::jsonb) as r;

-- WF-10 / B Get Target

PREPARE sh_audit_34 AS select operational.fn_get_upload_target($1::uuid,$2::uuid,$3::uuid,$4,$5) as r;

-- WF-10 / B Save Document

PREPARE sh_audit_35 AS select operational.fn_attach_document($1::uuid,$2::uuid,$3,$4,$5::uuid) as r;

-- WF-10 / C Update Check

PREPARE sh_audit_36 AS select operational.fn_update_background_check($1::uuid,$2::uuid,$3,$4,$5::uuid) as r;

-- WF-11 / A Check Readiness

PREPARE sh_audit_37 AS select operational.fn_ready_to_hire_check($1::uuid,$2::uuid,'["identity","education"]'::jsonb) as r;

-- WF-11 / A Mark Ready

PREPARE sh_audit_38 AS select operational.fn_transition_application($1::uuid,$2::uuid,'ready_to_hire',null,'all_hiring_conditions_met') as r;

-- WF-11 / B Confirm Hire

PREPARE sh_audit_39 AS select operational.fn_confirm_hire($1::uuid,$2::uuid,$3::uuid,'["identity","education"]'::jsonb) as r;

-- WF-12 / A Closure Check

PREPARE sh_audit_40 AS select operational.fn_requisition_closure_check($1::uuid,$2::uuid) as r;

-- WF-12 / A Close

PREPARE sh_audit_41 AS select operational.fn_close_requisition($1::uuid,$2::uuid,'filled',null,false) as r;

-- WF-12 / B Close

PREPARE sh_audit_42 AS select operational.fn_close_requisition($1::uuid,$2::uuid,$3,$4::uuid,$5::boolean) as r;

-- WF-13 / Due Reminders

PREPARE sh_audit_43 AS select * from automation.fn_due_reminders();

-- WF-13 / Resolve & Claim

PREPARE sh_audit_44 AS select $1::uuid as company_id, r.r_user_id as user_id, r.r_email as email,
  automation.fn_enqueue_notification($1::uuid, r.r_user_id, $4, $5, $6,
     $7 || ':' || coalesce(r.r_user_id::text, lower(r.r_email)), $8::jsonb) as q,
  $7 || ':' || coalesce(r.r_user_id::text, lower(r.r_email)) as dedupe_key, $9::text as subject, $10::text as html
from automation.fn_resolve_recipients($1::uuid, $2, $3) r;

-- WF-13 / Mark Sent

PREPARE sh_audit_45 AS select automation.fn_mark_notification($1::uuid,$2::uuid,$3,'sent',null) as ok;

-- WF-13 / Mark Failed (release key)

PREPARE sh_audit_46 AS select automation.fn_mark_notification($1::uuid,$2::uuid,$3,'failed',$4) as ok;

-- WF-14 / S Companies

PREPARE sh_audit_47 AS select id as company_id from operational.companies where status='active';

-- WF-14 / S KPIs

PREPARE sh_audit_48 AS select reporting.fn_report_kpis($1::uuid,$2::date,$3::date,null) as k;

-- WF-14 / S Recipients

PREPARE sh_audit_49 AS select string_agg(r_email, ',') as to_list from automation.fn_resolve_recipients($1::uuid,'role','admin');

-- WF-14 / M KPIs

PREPARE sh_audit_50 AS select reporting.fn_report_kpis($1::uuid,$2::date,$3::date,$4::uuid) as k;

-- WF-SVC-01 / Transition

PREPARE sh_audit_51 AS select operational.fn_transition_application($1::uuid,$2::uuid,$3,$4::uuid,$5) as r;

SELECT count(*) AS prepared_queries FROM pg_prepared_statements WHERE name LIKE 'sh_audit_%';

DEALLOCATE sh_audit_1;

DEALLOCATE sh_audit_2;

DEALLOCATE sh_audit_3;

DEALLOCATE sh_audit_4;

DEALLOCATE sh_audit_5;

DEALLOCATE sh_audit_6;

DEALLOCATE sh_audit_7;

DEALLOCATE sh_audit_8;

DEALLOCATE sh_audit_9;

DEALLOCATE sh_audit_10;

DEALLOCATE sh_audit_11;

DEALLOCATE sh_audit_12;

DEALLOCATE sh_audit_13;

DEALLOCATE sh_audit_14;

DEALLOCATE sh_audit_15;

DEALLOCATE sh_audit_16;

DEALLOCATE sh_audit_17;

DEALLOCATE sh_audit_18;

DEALLOCATE sh_audit_19;

DEALLOCATE sh_audit_20;

DEALLOCATE sh_audit_21;

DEALLOCATE sh_audit_22;

DEALLOCATE sh_audit_23;

DEALLOCATE sh_audit_24;

DEALLOCATE sh_audit_25;

DEALLOCATE sh_audit_26;

DEALLOCATE sh_audit_27;

DEALLOCATE sh_audit_28;

DEALLOCATE sh_audit_29;

DEALLOCATE sh_audit_30;

DEALLOCATE sh_audit_31;

DEALLOCATE sh_audit_32;

DEALLOCATE sh_audit_33;

DEALLOCATE sh_audit_34;

DEALLOCATE sh_audit_35;

DEALLOCATE sh_audit_36;

DEALLOCATE sh_audit_37;

DEALLOCATE sh_audit_38;

DEALLOCATE sh_audit_39;

DEALLOCATE sh_audit_40;

DEALLOCATE sh_audit_41;

DEALLOCATE sh_audit_42;

DEALLOCATE sh_audit_43;

DEALLOCATE sh_audit_44;

DEALLOCATE sh_audit_45;

DEALLOCATE sh_audit_46;

DEALLOCATE sh_audit_47;

DEALLOCATE sh_audit_48;

DEALLOCATE sh_audit_49;

DEALLOCATE sh_audit_50;

DEALLOCATE sh_audit_51;

ROLLBACK;
