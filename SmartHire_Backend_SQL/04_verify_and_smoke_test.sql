-- SmartHire AI | LOCAL ONLY | 04: structural checks and reversible functional test
-- Run as postgres in local Studio. Do not use on production.
BEGIN;
DO $$
DECLARE ca uuid; cb uuid; cand uuid; req uuid; app uuid; dep uuid; ev automation.workflow_events; v_count integer; v_stage text; v_status text;
BEGIN
  IF (SELECT count(*) FROM pg_tables WHERE schemaname='operational')<>15 OR (SELECT count(*) FROM pg_tables WHERE schemaname='automation')<>2 THEN RAISE EXCEPTION 'Expected 15 operational and 2 automation tables'; END IF;
  IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname IN ('operational','automation') AND NOT rowsecurity) THEN RAISE EXCEPTION 'RLS missing'; END IF;
  IF (SELECT count(*) FROM pg_views WHERE schemaname='reporting')<>4 OR (SELECT count(*) FROM pg_views WHERE schemaname='analytics')<>10 THEN RAISE EXCEPTION 'Unexpected view counts'; END IF;
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('reporting','analytics') AND c.relkind='v' AND NOT coalesce(c.reloptions @> ARRAY['security_invoker=true'],false)) THEN RAISE EXCEPTION 'A view is missing security_invoker'; END IF;
  INSERT INTO operational.companies(name) VALUES ('SMOKE TEST A') RETURNING id INTO ca;
  INSERT INTO operational.companies(name) VALUES ('SMOKE TEST B') RETURNING id INTO cb;
  INSERT INTO operational.departments(company_id,name) VALUES(ca,'Test department') RETURNING id INTO dep;
  INSERT INTO operational.candidates(company_id,full_name) VALUES(ca,'Test candidate') RETURNING id INTO cand;
  INSERT INTO operational.job_requisitions(company_id,department_id,requisition_code,title,description) VALUES(ca,dep,'TEST','Test job','Synthetic test') RETURNING id INTO req;
  BEGIN
    INSERT INTO operational.applications(company_id,candidate_id,requisition_id,application_code) VALUES(cb,cand,req,'CROSS-TENANT');
    RAISE EXCEPTION 'Cross-tenant application unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN
    INSERT INTO operational.job_requisitions(company_id,department_id,requisition_code,title,description) VALUES(cb,dep,'BAD-DEPT','Bad','Synthetic');
    RAISE EXCEPTION 'Cross-tenant department unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  INSERT INTO operational.applications(company_id,candidate_id,requisition_id,application_code) VALUES(ca,cand,req,'TEST') RETURNING id INTO app;
  BEGIN
    INSERT INTO operational.applications(company_id,candidate_id,requisition_id,application_code) VALUES(ca,cand,req,'DUP');
    RAISE EXCEPTION 'Duplicate application unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    UPDATE operational.applications SET ai_match_score=101 WHERE id=app;
    RAISE EXCEPTION 'Invalid AI score unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM operational.change_application_stage(ca,app,'applied','shortlisted');
  BEGIN
    PERFORM operational.change_application_stage(ca,app,'applied','interview');
    RAISE EXCEPTION 'Stale stage command unexpectedly accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  PERFORM operational.change_application_stage(ca,app,'shortlisted','hired');
  SELECT stage,status INTO v_stage,v_status FROM operational.applications WHERE id=app;
  IF v_stage IS DISTINCT FROM 'hired' OR v_status IS DISTINCT FROM 'hired' THEN RAISE EXCEPTION 'Stage/status sync failed'; END IF;
  SELECT count(*) INTO v_count FROM operational.application_stage_history WHERE application_id=app;
  IF v_count<>3 THEN RAISE EXCEPTION 'Expected 3 history rows, got %',v_count; END IF;
  SELECT count(*) INTO v_count FROM automation.workflow_events WHERE entity_id=app AND event_type IN ('application.created','application.stage_changed');
  IF v_count<>3 THEN RAISE EXCEPTION 'Expected 3 application events, got %',v_count; END IF;
  UPDATE operational.applications SET ai_match_score=75 WHERE id=app;
  IF (SELECT count(*) FROM automation.workflow_events WHERE entity_id=app)<>3 THEN RAISE EXCEPTION 'AI update created unexpected event'; END IF;
  IF (SELECT count(*) FROM automation.audit_logs WHERE entity_id=app)<4 THEN RAISE EXCEPTION 'Missing application audits'; END IF;
  INSERT INTO operational.candidate_documents(company_id,candidate_id,document_type,file_name,storage_path) VALUES(ca,cand,'resume','test.pdf','synthetic/test.pdf'),(ca,cand,'certificate','test2.pdf','synthetic/test2.pdf');
  INSERT INTO operational.interviews(company_id,application_id) VALUES(ca,app),(ca,app);
  INSERT INTO operational.offers(company_id,application_id,offer_version,job_title,salary) VALUES(ca,app,1,'Test',100),(ca,app,2,'Test',110);
  IF NOT EXISTS(SELECT 1 FROM reporting.vw_candidate_360 WHERE candidate_id=cand AND application_count=1 AND document_count=2) THEN RAISE EXCEPTION 'Candidate view grain failed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM reporting.vw_application_details WHERE application_id=app AND interview_count=2 AND offer_count=2) THEN RAISE EXCEPTION 'Application view grain failed'; END IF;
  IF (SELECT count(*) FROM analytics.fact_applications WHERE application_id=app)<>1 THEN RAISE EXCEPTION 'Fact grain failed'; END IF;
  SELECT * INTO ev FROM automation.claim_events(1,300,ca);
  IF ev.id IS NULL OR ev.status<>'processing' OR ev.attempt_count<>1 THEN RAISE EXCEPTION 'Claim failed'; END IF;
  IF automation.complete_event(ev.id,gen_random_uuid()) THEN RAISE EXCEPTION 'Invalid lease token accepted'; END IF;
  IF NOT automation.fail_event(ev.id,ev.lease_token,'synthetic retry',0) THEN RAISE EXCEPTION 'Retry failed'; END IF;
  -- Isolate this event from other synthetic events for a deterministic retry test.
  UPDATE automation.workflow_events SET available_at=clock_timestamp()+interval '1 day' WHERE company_id=ca AND id<>ev.id AND status='pending';
  SELECT * INTO ev FROM automation.claim_events(1,300,ca);
  IF ev.id IS NULL OR ev.attempt_count<>2 THEN RAISE EXCEPTION 'Second claim failed'; END IF;
  IF NOT automation.complete_event(ev.id,ev.lease_token) THEN RAISE EXCEPTION 'Completion failed'; END IF;
  IF (SELECT status FROM automation.workflow_events WHERE id=ev.id)<>'completed' THEN RAISE EXCEPTION 'Completion status failed'; END IF;
  RAISE NOTICE 'PASS: core constraints, tenant FKs, stage history, events, audit metadata, view grains, queue retry and acknowledgment';
END $$;
-- All synthetic changes are reverted, including their outbox events and audits.
ROLLBACK;
