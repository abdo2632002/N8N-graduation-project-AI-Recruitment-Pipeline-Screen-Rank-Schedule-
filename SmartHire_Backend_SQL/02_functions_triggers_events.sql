-- SmartHire AI | LOCAL ONLY | 02: internal database logic
-- Run once after 01. No HTTP, no n8n, no application-facing grants.
BEGIN;
CREATE FUNCTION operational.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE FUNCTION operational.guard_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR
     (to_jsonb(NEW)->'company_id') IS DISTINCT FROM (to_jsonb(OLD)->'company_id') THEN
    RAISE EXCEPTION 'Record id and tenant id are immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;

-- Auth hook deliberately deferred to the authentication migration. No changes to auth.users here.
-- Commands are internal, invoker-rights, and unavailable to application roles until security review.
CREATE FUNCTION operational.create_company_with_owner(p_name text, p_owner uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF p_name IS NULL OR btrim(p_name)='' OR p_owner IS NULL THEN RAISE EXCEPTION 'Name and owner required'; END IF;
  INSERT INTO operational.companies(name) VALUES (btrim(p_name)) RETURNING id INTO v_id;
  INSERT INTO operational.company_members(company_id,user_id,role) VALUES(v_id,p_owner,'company_admin');
  RETURN v_id;
END $$;

-- Compare-and-set command: caller must supply current stage to avoid lost updates.
-- Stage transition authorization / full state machine will be defined in security/business review.
CREATE FUNCTION operational.change_application_stage(p_company uuid,p_application uuid,p_expected text,p_next text)
RETURNS operational.applications LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_row operational.applications;
BEGIN
  IF p_expected IS NULL OR p_next IS NULL OR p_expected=p_next THEN RAISE EXCEPTION 'Distinct expected and next stages required'; END IF;
  UPDATE operational.applications SET stage=p_next
   WHERE company_id=p_company AND id=p_application AND stage=p_expected RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Application missing or stage has changed' USING ERRCODE='P0001'; END IF;
  RETURN v_row;
END $$;

-- Stage is authoritative for the coarse application status.
CREATE FUNCTION operational.sync_application_status() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.status := CASE WHEN NEW.stage IN ('hired','rejected','withdrawn') THEN NEW.stage ELSE 'active' END;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_application_status BEFORE INSERT OR UPDATE ON operational.applications
FOR EACH ROW EXECUTE FUNCTION operational.sync_application_status();

CREATE FUNCTION operational.track_application_stage() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_from text;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.stage IS NOT DISTINCT FROM OLD.stage THEN RETURN NEW; END IF;
    v_from := OLD.stage;
  END IF;
  INSERT INTO operational.application_stage_history(company_id,application_id,from_stage,to_stage,changed_by)
    VALUES(NEW.company_id,NEW.id,v_from,NEW.stage,auth.uid());
  RETURN NEW;
END $$;
CREATE TRIGGER trg_application_history AFTER INSERT OR UPDATE OF stage ON operational.applications
FOR EACH ROW EXECUTE FUNCTION operational.track_application_stage();

CREATE FUNCTION automation.enqueue_event(p_company uuid,p_type text,p_entity text,p_id uuid,p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO automation.workflow_events(id,company_id,event_key,event_type,entity_type,entity_id,payload)
  VALUES(v_id,p_company,v_id::text,p_type,p_entity,p_id,p_payload);
  RETURN v_id;
END $$;

-- Audits are metadata only (no CVs, PII, salary, notes or raw row snapshots).
-- No DELETE audits in this baseline; hard-delete/retention policy must be designed before production.
CREATE FUNCTION automation.capture_business_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE jnew jsonb := to_jsonb(NEW); jold jsonb; v_company uuid; v_event text; v_payload jsonb := '{}'::jsonb; v_fields jsonb;
BEGIN
  IF TG_OP='UPDATE' THEN
    jold := to_jsonb(OLD);
    IF (jnew - 'updated_at') = (jold - 'updated_at') THEN RETURN NEW; END IF;
  END IF;
  IF TG_TABLE_NAME='companies' THEN v_company := NEW.id;
  ELSE v_company := (jnew->>'company_id')::uuid; END IF;
  IF TG_OP='UPDATE' THEN
    SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) INTO v_fields
      FROM jsonb_object_keys(jnew - 'updated_at') AS x(k) WHERE jnew->k IS DISTINCT FROM jold->k;
  END IF;
  INSERT INTO automation.audit_logs(company_id,actor_user_id,entity_type,entity_id,action,old_data,new_data)
    VALUES(v_company,auth.uid(),TG_TABLE_NAME,NEW.id,lower(TG_OP),NULL,
           CASE WHEN TG_OP='UPDATE' THEN jsonb_build_object('changed_fields',v_fields) ELSE '{}'::jsonb END);
  -- Selective workflow candidates, not every write. No AI-result update loops.
  IF TG_OP='INSERT' THEN
    v_event := CASE TG_TABLE_NAME
      WHEN 'companies' THEN 'company.created'
      WHEN 'company_members' THEN 'company.member_added'
      WHEN 'job_requisitions' THEN 'requisition.created'
      WHEN 'job_postings' THEN 'job_posting.created'
      WHEN 'candidate_documents' THEN 'candidate_document.created'
      WHEN 'applications' THEN 'application.created'
      WHEN 'interviews' THEN 'interview.created'
      WHEN 'offers' THEN 'offer.created'
      WHEN 'background_checks' THEN 'background_check.created' END;
  ELSIF TG_TABLE_NAME='applications' AND jnew->'stage' IS DISTINCT FROM jold->'stage' THEN
    v_event := 'application.stage_changed';
    v_payload := jsonb_build_object('from_stage',jold->'stage','to_stage',jnew->'stage');
  ELSIF TG_TABLE_NAME='offers' AND jnew->'offer_status' IS DISTINCT FROM jold->'offer_status' THEN
    v_event := 'offer.status_changed';
    v_payload := jsonb_build_object('from_status',jold->'offer_status','to_status',jnew->'offer_status');
  ELSIF TG_TABLE_NAME IN ('companies','job_requisitions','job_postings','requisition_approvals','interviews','background_checks')
    AND jnew->'status' IS DISTINCT FROM jold->'status' THEN
    v_event := CASE TG_TABLE_NAME WHEN 'companies' THEN 'company' WHEN 'job_requisitions' THEN 'requisition'
      WHEN 'job_postings' THEN 'job_posting' WHEN 'requisition_approvals' THEN 'requisition_approval'
      WHEN 'interviews' THEN 'interview' ELSE 'background_check' END || '.status_changed';
    v_payload := jsonb_build_object('from_status',jold->'status','to_status',jnew->'status');
  ELSIF TG_TABLE_NAME='company_members' AND (jnew->'role' IS DISTINCT FROM jold->'role' OR jnew->'is_active' IS DISTINCT FROM jold->'is_active') THEN
    v_event := 'company.member_changed';
  END IF;
  IF v_event IS NOT NULL THEN
    PERFORM automation.enqueue_event(v_company,v_event,TG_TABLE_NAME,NEW.id,v_payload);
  END IF;
  RETURN NEW;
END $$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','companies','job_requisitions','candidates','applications'] LOOP
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON operational.%I FOR EACH ROW EXECUTE FUNCTION operational.set_updated_at()',t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['profiles','companies','company_members','departments','job_requisitions','requisition_approvals','job_postings','candidates','candidate_documents','applications','application_stage_history','interviews','interview_feedback','offers','background_checks'] LOOP
    EXECUTE format('CREATE TRIGGER trg_guard_identity BEFORE UPDATE ON operational.%I FOR EACH ROW EXECUTE FUNCTION operational.guard_identity()',t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['companies','company_members','departments','job_requisitions','requisition_approvals','job_postings','candidates','candidate_documents','applications','interviews','interview_feedback','offers','background_checks'] LOOP
    EXECUTE format('CREATE TRIGGER trg_business_change AFTER INSERT OR UPDATE ON operational.%I FOR EACH ROW EXECUTE FUNCTION automation.capture_business_change()',t);
  END LOOP;
END $$;

-- Worker queue: atomic claim, lease, fenced acknowledgment, retry and terminal failure.
-- n8n integration contract must be reviewed with workflow author; no network calls here.
CREATE FUNCTION automation.claim_events(p_limit integer DEFAULT 10,p_lease_seconds integer DEFAULT 300,p_company uuid DEFAULT NULL)
RETURNS SETOF automation.workflow_events LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 10 AND 3600 THEN RAISE EXCEPTION 'Invalid claim parameters'; END IF;
  UPDATE automation.workflow_events e SET status='failed',error_message='Lease expired; attempts exhausted',processed_at=clock_timestamp(),lease_until=NULL,lease_token=NULL
    WHERE e.id IN (SELECT x.id FROM automation.workflow_events x WHERE x.status='processing' AND x.lease_until<=clock_timestamp()
      AND x.attempt_count>=x.max_attempts AND (p_company IS NULL OR x.company_id=p_company) FOR UPDATE SKIP LOCKED);
  RETURN QUERY WITH ready AS (
    SELECT e.id FROM automation.workflow_events e
    WHERE (p_company IS NULL OR e.company_id=p_company) AND e.attempt_count<e.max_attempts
      AND ((e.status='pending' AND e.available_at<=clock_timestamp()) OR (e.status='processing' AND e.lease_until<=clock_timestamp()))
    ORDER BY e.created_at,e.id LIMIT p_limit FOR UPDATE SKIP LOCKED
  ) UPDATE automation.workflow_events e SET status='processing',attempt_count=e.attempt_count+1,
    lease_until=clock_timestamp()+make_interval(secs=>p_lease_seconds),lease_token=gen_random_uuid(),processed_at=NULL
    FROM ready WHERE e.id=ready.id RETURNING e.*;
END $$;

CREATE FUNCTION automation.complete_event(p_id uuid,p_token uuid) RETURNS boolean
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  UPDATE automation.workflow_events SET status='completed',processed_at=clock_timestamp(),lease_until=NULL,lease_token=NULL,error_message=NULL
    WHERE id=p_id AND status='processing' AND lease_token=p_token AND lease_until>clock_timestamp();
  RETURN FOUND;
END $$;
CREATE FUNCTION automation.fail_event(p_id uuid,p_token uuid,p_error text,p_retry_seconds integer DEFAULT 60) RETURNS boolean
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF p_retry_seconds IS NULL OR p_retry_seconds NOT BETWEEN 0 AND 86400 THEN RAISE EXCEPTION 'Invalid retry delay'; END IF;
  UPDATE automation.workflow_events SET status=CASE WHEN attempt_count>=max_attempts THEN 'failed' ELSE 'pending' END,
    error_message=left(coalesce(p_error,'Worker failure'),1000),available_at=clock_timestamp()+make_interval(secs=>p_retry_seconds),
    processed_at=CASE WHEN attempt_count>=max_attempts THEN clock_timestamp() ELSE NULL END,lease_until=NULL,lease_token=NULL
    WHERE id=p_id AND status='processing' AND lease_token=p_token AND lease_until>clock_timestamp();
  RETURN FOUND;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operational, automation FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
