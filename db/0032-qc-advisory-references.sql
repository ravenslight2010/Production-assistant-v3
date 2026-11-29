-- Versioned exact-text QC references and literal-only run observations.
-- Comparisons are advisory evidence; they never decode dates or infer expected text.

BEGIN;

ALTER TABLE v3.qc_records DROP CONSTRAINT IF EXISTS qc_records_kind_check;
ALTER TABLE v3.qc_records ADD CONSTRAINT qc_records_kind_check CHECK (kind IN (
  'lot', 'weight-check', 'brix-check', 'target-set', 'component-check', 'allergen-review',
  'cleaning', 'cleaning-verification', 'sign-off', 'reference-published', 'reference-status',
  'label-check', 'date-code-check'
));
ALTER TABLE v3.qc_audit_events DROP CONSTRAINT IF EXISTS qc_audit_events_action_check;
ALTER TABLE v3.qc_audit_events ADD CONSTRAINT qc_audit_events_action_check CHECK (action IN (
  'record-created', 'target-saved', 'component-recorded', 'allergen-reviewed', 'cleaning-recorded',
  'cleaning-verified', 'run-signed-off', 'reference-published', 'reference-status-changed'
));
ALTER TABLE v3.qc_outbox_events DROP CONSTRAINT IF EXISTS qc_outbox_events_event_type_check;
ALTER TABLE v3.qc_outbox_events ADD CONSTRAINT qc_outbox_events_event_type_check CHECK (event_type IN (
  'qc.recorded', 'qc.target_saved', 'qc.component_recorded', 'qc.allergen_reviewed',
  'qc.cleaning_recorded', 'qc.cleaning_verified', 'qc.run_signed_off',
  'qc.reference_saved', 'qc.reference_status_changed'
));

CREATE TABLE IF NOT EXISTS v3.qc_references (
  facility_id uuid NOT NULL REFERENCES v3.facility_scope(facility_id),
  reference_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('label', 'date-code')),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 160),
  revision bigint NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
  status text NOT NULL CHECK (status IN ('active', 'withdrawn')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  updated_by uuid NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (facility_id, reference_id),
  CHECK (updated_at >= created_at)
);

CREATE INDEX IF NOT EXISTS qc_references_subject_idx
  ON v3.qc_references(facility_id, kind, subject, status, reference_id);

CREATE TABLE IF NOT EXISTS v3.qc_reference_versions (
  facility_id uuid NOT NULL,
  reference_id uuid NOT NULL,
  revision bigint NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
  kind text NOT NULL CHECK (kind IN ('label', 'date-code')),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 160),
  exact_text text NOT NULL CHECK (length(exact_text) BETWEEN 1 AND 1000),
  status text NOT NULL CHECK (status IN ('active', 'withdrawn')),
  actor_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (facility_id, reference_id, revision),
  FOREIGN KEY (facility_id, reference_id)
    REFERENCES v3.qc_references(facility_id, reference_id) ON DELETE RESTRICT
);

DROP TRIGGER IF EXISTS qc_reference_versions_append_only ON v3.qc_reference_versions;
CREATE TRIGGER qc_reference_versions_append_only
  BEFORE UPDATE OR DELETE ON v3.qc_reference_versions
  FOR EACH ROW EXECUTE FUNCTION v3.reject_immutable_row_mutation();

CREATE OR REPLACE FUNCTION v3.qc_reference_version_json(p_version v3.qc_reference_versions)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT jsonb_build_object(
    'referenceId', p_version.reference_id,
    'kind', p_version.kind,
    'subject', p_version.subject,
    'text', p_version.exact_text,
    'revision', p_version.revision,
    'status', p_version.status,
    'updatedBy', p_version.actor_id,
    'updatedAt', to_char(p_version.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
$$;

CREATE OR REPLACE FUNCTION v3.qc_reference_json(p_reference v3.qc_references)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
  SELECT (
    SELECT v3.qc_reference_version_json(v)
    FROM v3.qc_reference_versions v
    WHERE v.facility_id = p_reference.facility_id
      AND v.reference_id = p_reference.reference_id
      AND v.revision = p_reference.revision
  ) || jsonb_build_object(
    'createdBy', p_reference.created_by,
    'createdAt', to_char(p_reference.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'versions', COALESCE((
      SELECT jsonb_agg(v3.qc_reference_version_json(v) ORDER BY v.revision DESC)
      FROM v3.qc_reference_versions v
      WHERE v.facility_id = p_reference.facility_id
        AND v.reference_id = p_reference.reference_id
    ), '[]'::jsonb)
  )
$$;

CREATE OR REPLACE FUNCTION v3.list_qc_references(p_actor_id uuid, p_filters jsonb, p_cursor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_kind text;
  v_status text;
  v_query text;
  v_after_subject text;
  v_encoded text;
  v_after_id uuid;
  v_rows jsonb;
  v_next text;
  v_last_subject text;
  v_last_id uuid;
  v_count integer;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'record-qc');
  v_facility := v3.account_facility_id();
  IF jsonb_typeof(p_filters) IS DISTINCT FROM 'object'
     OR p_filters - ARRAY['kind','status','query'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid QC reference filters' USING ERRCODE = '22023';
  END IF;
  v_kind := p_filters->>'kind';
  v_status := p_filters->>'status';
  v_query := p_filters->>'query';
  IF (v_kind IS NOT NULL AND v_kind NOT IN ('label','date-code'))
     OR (v_status IS NOT NULL AND v_status NOT IN ('active','withdrawn'))
     OR (v_query IS NOT NULL AND (length(v_query) > 160 OR v_query ~ '[[:cntrl:]]')) THEN
    RAISE EXCEPTION 'Invalid QC reference filters' USING ERRCODE = '22023';
  END IF;
  IF p_cursor IS NOT NULL THEN
    IF p_cursor !~ '^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$' THEN
      RAISE EXCEPTION 'Invalid QC reference cursor' USING ERRCODE = '22023';
    END IF;
    BEGIN
      v_encoded := translate(split_part(p_cursor, '.', 1), '-_', '+/');
      v_encoded := rpad(v_encoded, ((length(v_encoded) + 3) / 4) * 4, '=');
      v_after_subject := convert_from(decode(v_encoded, 'base64'), 'UTF8');
      v_after_id := split_part(p_cursor, '.', 2)::uuid;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'Invalid QC reference cursor' USING ERRCODE = '22023';
    END;
  END IF;

  WITH page AS (
    SELECT r.*
    FROM v3.qc_references r
    WHERE r.facility_id = v_facility
      AND (v_kind IS NULL OR r.kind = v_kind)
      AND (v_status IS NULL OR r.status = v_status)
      AND (v_query IS NULL OR r.subject ILIKE '%' || v_query || '%')
      AND (p_cursor IS NULL OR (r.subject, r.reference_id) > (v_after_subject, v_after_id))
    ORDER BY r.subject, r.reference_id
    LIMIT 51
  ), collected AS (
    SELECT jsonb_agg(v3.qc_reference_json(r) ORDER BY r.subject, r.reference_id) AS rows,
      count(*) AS count, max(r.subject) AS unused
    FROM page r
  )
  SELECT COALESCE(rows, '[]'::jsonb), count INTO v_rows, v_count FROM collected;

  IF v_count > 50 THEN
    v_rows := (SELECT jsonb_agg(value ORDER BY (value->>'subject'), (value->>'referenceId'))
      FROM (SELECT value FROM jsonb_array_elements(v_rows) AS value LIMIT 50) limited);
    SELECT value->>'subject', (value->>'referenceId')::uuid
      INTO v_last_subject, v_last_id
      FROM jsonb_array_elements(v_rows) AS value
      ORDER BY value->>'subject' DESC, value->>'referenceId' DESC
      LIMIT 1;
    v_next := translate(encode(convert_to(v_last_subject, 'UTF8'), 'base64'), '+/=', '-_')
      || '.' || v_last_id::text;
  END IF;
  RETURN jsonb_build_object('references', COALESCE(v_rows, '[]'::jsonb), 'nextCursor', v_next);
END
$$;

CREATE OR REPLACE FUNCTION v3.write_qc_reference_evidence(
  p_facility uuid, p_actor_id uuid, p_request_id text, p_reference v3.qc_references,
  p_kind text, p_action text, p_event_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_record v3.qc_records%ROWTYPE;
  v_details jsonb;
BEGIN
  SELECT v3.qc_reference_version_json(v) - ARRAY['updatedBy','updatedAt'] INTO v_details
    FROM v3.qc_reference_versions v
    WHERE v.facility_id = p_reference.facility_id
      AND v.reference_id = p_reference.reference_id
      AND v.revision = p_reference.revision;
  INSERT INTO v3.qc_records(facility_id, run_id, kind, actor_id, details)
    VALUES (p_facility, NULL, p_kind, p_actor_id, v_details)
    RETURNING * INTO v_record;
  INSERT INTO v3.qc_audit_events(facility_id, actor_id, action, record_id, request_id, changed_fields)
    VALUES (p_facility, p_actor_id, p_action, v_record.record_id, p_request_id,
      CASE WHEN p_kind = 'reference-published' THEN '["text"]'::jsonb ELSE '["status"]'::jsonb END);
  INSERT INTO v3.qc_outbox_events(facility_id, record_id, qc_sequence, event_type, payload)
    VALUES (p_facility, v_record.record_id, v_record.sequence, p_event_type, jsonb_build_object(
      'recordId', v_record.record_id, 'referenceId', p_reference.reference_id,
      'revision', p_reference.revision));
END
$$;

CREATE OR REPLACE FUNCTION v3.publish_qc_reference(
  p_actor_id uuid, p_request_id text, p_request_hash text,
  p_reference_id uuid, p_expected_revision bigint, p_details jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_replay jsonb;
  v_existing v3.qc_references%ROWTYPE;
  v_reference v3.qc_references%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_response jsonb;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'manage-qc');
  v_facility := v3.account_facility_id();
  IF p_reference_id IS NULL OR p_expected_revision IS NULL
     OR p_expected_revision < 0 OR p_expected_revision > 9007199254740991
     OR jsonb_typeof(p_details) IS DISTINCT FROM 'object'
     OR p_details - ARRAY['kind','subject','text'] <> '{}'::jsonb
     OR NOT (p_details ?& ARRAY['kind','subject','text'])
     OR jsonb_typeof(p_details->'kind') IS DISTINCT FROM 'string'
     OR p_details->>'kind' NOT IN ('label','date-code')
     OR jsonb_typeof(p_details->'subject') IS DISTINCT FROM 'string'
     OR length(p_details->>'subject') NOT BETWEEN 1 AND 160
     OR p_details->>'subject' ~ '[[:cntrl:]]'
     OR p_details->>'subject' <> btrim(normalize(p_details->>'subject', NFC))
     OR jsonb_typeof(p_details->'text') IS DISTINCT FROM 'string'
     OR length(p_details->>'text') NOT BETWEEN 1 AND 1000
     OR p_details->>'text' ~ '[[:cntrl:]]'
     OR p_details->>'text' <> btrim(normalize(p_details->>'text', NFC)) THEN
    RAISE EXCEPTION 'Invalid QC reference request' USING ERRCODE = '22023';
  END IF;
  v_replay := v3.qc_replay(p_actor_id, p_request_id, p_request_hash);
  IF v_replay IS NOT NULL THEN RETURN v_replay; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility::text || ':qc-reference:' || p_reference_id::text, 0));
  SELECT * INTO v_existing FROM v3.qc_references
    WHERE facility_id = v_facility AND reference_id = p_reference_id FOR UPDATE;
  IF (NOT FOUND AND p_expected_revision <> 0)
     OR (FOUND AND (v_existing.revision <> p_expected_revision OR v_existing.status <> 'active'
       OR v_existing.kind <> p_details->>'kind' OR v_existing.subject <> p_details->>'subject')) THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'replayed', false)
      || v3.list_qc_references(p_actor_id, '{}'::jsonb, NULL);
  END IF;

  IF NOT FOUND THEN
    INSERT INTO v3.qc_references(
      facility_id, reference_id, kind, subject, revision, status,
      created_by, created_at, updated_by, updated_at
    ) VALUES (
      v_facility, p_reference_id, p_details->>'kind', p_details->>'subject', 1, 'active',
      p_actor_id, v_now, p_actor_id, v_now
    ) RETURNING * INTO v_reference;
  ELSE
    UPDATE v3.qc_references SET revision = revision + 1, updated_by = p_actor_id, updated_at = v_now
      WHERE facility_id = v_facility AND reference_id = p_reference_id
      RETURNING * INTO v_reference;
  END IF;
  INSERT INTO v3.qc_reference_versions(
    facility_id, reference_id, revision, kind, subject, exact_text, status, actor_id, recorded_at
  ) VALUES (
    v_facility, v_reference.reference_id, v_reference.revision, v_reference.kind, v_reference.subject,
    p_details->>'text', 'active', p_actor_id, v_now
  );
  PERFORM v3.write_qc_reference_evidence(v_facility, p_actor_id, p_request_id, v_reference,
    'reference-published', 'reference-published', 'qc.reference_saved');
  v_response := jsonb_build_object('outcome', 'accepted', 'replayed', false,
    'reference', v3.qc_reference_json(v_reference))
    || v3.list_qc_references(p_actor_id, '{}'::jsonb, NULL);
  INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (v_facility, p_actor_id, p_request_id, p_request_hash, v_response);
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION v3.set_qc_reference_status(
  p_actor_id uuid, p_request_id text, p_request_hash text,
  p_reference_id uuid, p_expected_revision bigint, p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_replay jsonb;
  v_existing v3.qc_references%ROWTYPE;
  v_reference v3.qc_references%ROWTYPE;
  v_version v3.qc_reference_versions%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_response jsonb;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'manage-qc');
  v_facility := v3.account_facility_id();
  IF p_reference_id IS NULL OR p_expected_revision IS NULL
     OR p_expected_revision < 1 OR p_expected_revision > 9007199254740991
     OR p_status NOT IN ('active','withdrawn') THEN
    RAISE EXCEPTION 'Invalid QC reference status request' USING ERRCODE = '22023';
  END IF;
  v_replay := v3.qc_replay(p_actor_id, p_request_id, p_request_hash);
  IF v_replay IS NOT NULL THEN RETURN v_replay; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility::text || ':qc-reference:' || p_reference_id::text, 0));
  SELECT * INTO v_existing FROM v3.qc_references
    WHERE facility_id = v_facility AND reference_id = p_reference_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'QC reference not found' USING ERRCODE = 'P0002'; END IF;
  IF v_existing.revision <> p_expected_revision OR v_existing.status = p_status THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'replayed', false)
      || v3.list_qc_references(p_actor_id, '{}'::jsonb, NULL);
  END IF;
  SELECT * INTO STRICT v_version FROM v3.qc_reference_versions
    WHERE facility_id = v_facility AND reference_id = p_reference_id AND revision = p_expected_revision;
  UPDATE v3.qc_references SET status = p_status, revision = revision + 1,
    updated_by = p_actor_id, updated_at = v_now
    WHERE facility_id = v_facility AND reference_id = p_reference_id
    RETURNING * INTO v_reference;
  INSERT INTO v3.qc_reference_versions(
    facility_id, reference_id, revision, kind, subject, exact_text, status, actor_id, recorded_at
  ) VALUES (
    v_facility, p_reference_id, v_reference.revision, v_version.kind, v_version.subject,
    v_version.exact_text, p_status, p_actor_id, v_now
  );
  PERFORM v3.write_qc_reference_evidence(v_facility, p_actor_id, p_request_id, v_reference,
    'reference-status', 'reference-status-changed', 'qc.reference_status_changed');
  v_response := jsonb_build_object('outcome', 'accepted', 'replayed', false,
    'reference', v3.qc_reference_json(v_reference))
    || v3.list_qc_references(p_actor_id, '{}'::jsonb, NULL);
  INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (v_facility, p_actor_id, p_request_id, p_request_hash, v_response);
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION v3.write_qc_literal_check(
  p_actor_id uuid, p_request_id text, p_request_hash text,
  p_run_id uuid, p_kind text, p_details jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_reference_kind text;
  v_replay jsonb;
  v_reference v3.qc_references%ROWTYPE;
  v_version v3.qc_reference_versions%ROWTYPE;
  v_matches integer := 0;
  v_withdrawn integer := 0;
  v_snapshot jsonb := NULL;
  v_outcome text := 'not-evaluated';
  v_reason text;
  v_expected_revision bigint;
  v_record v3.qc_records%ROWTYPE;
  v_details jsonb;
  v_response jsonb;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'record-qc');
  v_facility := v3.account_facility_id();
  v_reference_kind := CASE p_kind WHEN 'label-check' THEN 'label' WHEN 'date-code-check' THEN 'date-code' ELSE NULL END;
  IF v_reference_kind IS NULL OR p_run_id IS NULL
     OR jsonb_typeof(p_details) IS DISTINCT FROM 'object'
     OR p_details - ARRAY['subject','observedText','referenceId','expectedReferenceRevision','notes'] <> '{}'::jsonb
     OR NOT (p_details ?& ARRAY['subject','observedText','referenceId','expectedReferenceRevision','notes'])
     OR jsonb_typeof(p_details->'subject') IS DISTINCT FROM 'string'
     OR length(p_details->>'subject') NOT BETWEEN 1 AND 160
     OR p_details->>'subject' ~ '[[:cntrl:]]'
     OR p_details->>'subject' <> btrim(normalize(p_details->>'subject', NFC))
     OR jsonb_typeof(p_details->'observedText') IS DISTINCT FROM 'string'
     OR length(p_details->>'observedText') NOT BETWEEN 1 AND 1000
     OR p_details->>'observedText' ~ '[[:cntrl:]]'
     OR p_details->>'observedText' <> btrim(normalize(p_details->>'observedText', NFC))
     OR (p_details->'referenceId' <> 'null'::jsonb AND jsonb_typeof(p_details->'referenceId') IS DISTINCT FROM 'string')
     OR jsonb_typeof(p_details->'notes') IS DISTINCT FROM 'string'
     OR length(p_details->>'notes') > 1000 OR p_details->>'notes' ~ '[[:cntrl:]]'
     OR (p_details->'expectedReferenceRevision' <> 'null'::jsonb AND (
       jsonb_typeof(p_details->'expectedReferenceRevision') IS DISTINCT FROM 'number'
       OR p_details->>'expectedReferenceRevision' !~ '^[1-9][0-9]{0,15}$'
       OR (p_details->>'expectedReferenceRevision')::bigint > 9007199254740991)) THEN
    RAISE EXCEPTION 'Invalid QC literal check request' USING ERRCODE = '22023';
  END IF;
  v_expected_revision := NULLIF(p_details->>'expectedReferenceRevision', '')::bigint;
  v_replay := v3.qc_replay(p_actor_id, p_request_id, p_request_hash);
  IF v_replay IS NOT NULL THEN RETURN v_replay; END IF;
  IF NOT EXISTS (SELECT 1 FROM v3.runs WHERE facility_id = v_facility AND id = p_run_id) THEN
    RAISE EXCEPTION 'QC run not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_details->'referenceId' <> 'null'::jsonb THEN
    SELECT r.* INTO v_reference FROM v3.qc_references r
      WHERE r.facility_id = v_facility AND r.reference_id = (p_details->>'referenceId')::uuid;
    IF FOUND THEN
      SELECT v.* INTO v_version FROM v3.qc_reference_versions v
        WHERE v.facility_id = v_facility AND v.reference_id = v_reference.reference_id
          AND v.revision = v_reference.revision;
      v_snapshot := v3.qc_reference_version_json(v_version);
      IF v_reference.kind <> v_reference_kind OR v_reference.subject <> p_details->>'subject' THEN
        v_reason := 'inapplicable';
      ELSIF v_reference.status = 'withdrawn' THEN
        v_reason := 'withdrawn';
      ELSIF v_expected_revision IS NOT NULL AND v_reference.revision <> v_expected_revision THEN
        v_reason := 'stale';
      END IF;
    ELSE
      v_reason := 'missing';
    END IF;
  ELSE
    SELECT count(*) INTO v_matches FROM (
      SELECT 1 FROM v3.qc_references r
      WHERE r.facility_id = v_facility AND r.kind = v_reference_kind
        AND r.subject = p_details->>'subject' AND r.status = 'active'
      LIMIT 2
    ) active_matches;
    IF v_matches > 1 THEN
      v_reason := 'ambiguous';
    ELSIF v_matches = 1 THEN
      SELECT r.* INTO v_reference FROM v3.qc_references r
        WHERE r.facility_id = v_facility AND r.kind = v_reference_kind
          AND r.subject = p_details->>'subject' AND r.status = 'active';
      SELECT v.* INTO v_version FROM v3.qc_reference_versions v
        WHERE v.facility_id = v_facility AND v.reference_id = v_reference.reference_id
          AND v.revision = v_reference.revision;
      v_snapshot := v3.qc_reference_version_json(v_version);
      IF v_expected_revision IS NOT NULL AND v_reference.revision <> v_expected_revision THEN
        v_reason := 'stale';
      END IF;
    ELSE
      SELECT count(*) INTO v_withdrawn FROM v3.qc_references r
        WHERE r.facility_id = v_facility AND r.kind = v_reference_kind
          AND r.subject = p_details->>'subject' AND r.status = 'withdrawn';
      v_reason := CASE WHEN v_withdrawn > 0 THEN 'withdrawn' ELSE 'missing' END;
    END IF;
  END IF;

  IF v_reason IS NULL THEN
    v_outcome := CASE WHEN v_version.exact_text = p_details->>'observedText' THEN 'pass' ELSE 'fail' END;
  END IF;
  v_details := p_details || jsonb_build_object(
    'comparison', 'literal-nfc-trim',
    'reference', v_snapshot,
    'outcome', v_outcome,
    'notEvaluatedReason', v_reason,
    'notes', btrim(p_details->>'notes')
  );
  INSERT INTO v3.qc_records(facility_id, run_id, kind, actor_id, details)
    VALUES (v_facility, p_run_id, p_kind, p_actor_id, v_details)
    RETURNING * INTO v_record;
  INSERT INTO v3.qc_audit_events(facility_id, actor_id, action, record_id, request_id, changed_fields)
    VALUES (v_facility, p_actor_id, 'record-created', v_record.record_id, p_request_id, '["details"]'::jsonb);
  INSERT INTO v3.qc_outbox_events(facility_id, record_id, qc_sequence, event_type, payload)
    VALUES (v_facility, v_record.record_id, v_record.sequence, 'qc.recorded', jsonb_build_object(
      'recordId', v_record.record_id, 'runId', v_record.run_id, 'kind', v_record.kind));
  v_response := jsonb_build_object('outcome', 'accepted', 'replayed', false,
    'record', v3.qc_record_json(v_record)) || v3.get_qc_run_dashboard(p_actor_id, p_run_id);
  INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (v_facility, p_actor_id, p_request_id, p_request_hash, v_response);
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION v3.record_qc_label_check(p_actor_id uuid, p_request_id text, p_request_hash text, p_run_id uuid, p_details jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, v3 AS $$
  SELECT v3.write_qc_literal_check(p_actor_id, p_request_id, p_request_hash, p_run_id, 'label-check', p_details)
$$;

CREATE OR REPLACE FUNCTION v3.record_qc_date_code_check(p_actor_id uuid, p_request_id text, p_request_hash text, p_run_id uuid, p_details jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, v3 AS $$
  SELECT v3.write_qc_literal_check(p_actor_id, p_request_id, p_request_hash, p_run_id, 'date-code-check', p_details)
$$;

COMMIT;
