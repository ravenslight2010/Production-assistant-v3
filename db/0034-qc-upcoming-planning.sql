-- Upcoming-QC planning and advisory applied-recipe / committed-import review.
-- Sources remain owned by schedules and imports; QC stores links, aggregate
-- snapshots, reviewer notes, exact receipts, and append-only review history.

BEGIN;

ALTER TABLE v3.qc_records DROP CONSTRAINT IF EXISTS qc_records_kind_check;
ALTER TABLE v3.qc_records ADD CONSTRAINT qc_records_kind_check CHECK (kind IN (
  'lot', 'weight-check', 'brix-check', 'target-set', 'component-check', 'allergen-review',
  'cleaning', 'cleaning-verification', 'sign-off', 'reference-published', 'reference-status',
  'label-check', 'date-code-check', 'planning-list-saved', 'planning-item-reviewed'
));
ALTER TABLE v3.qc_audit_events DROP CONSTRAINT IF EXISTS qc_audit_events_action_check;
ALTER TABLE v3.qc_audit_events ADD CONSTRAINT qc_audit_events_action_check CHECK (action IN (
  'record-created', 'target-saved', 'component-recorded', 'allergen-reviewed', 'cleaning-recorded',
  'cleaning-verified', 'run-signed-off', 'reference-published', 'reference-status-changed',
  'planning-list-saved', 'planning-item-reviewed'
));
ALTER TABLE v3.qc_outbox_events DROP CONSTRAINT IF EXISTS qc_outbox_events_event_type_check;
ALTER TABLE v3.qc_outbox_events ADD CONSTRAINT qc_outbox_events_event_type_check CHECK (event_type IN (
  'qc.recorded', 'qc.target_saved', 'qc.component_recorded', 'qc.allergen_reviewed',
  'qc.cleaning_recorded', 'qc.cleaning_verified', 'qc.run_signed_off',
  'qc.reference_saved', 'qc.reference_status_changed',
  'qc.planning_list_saved', 'qc.planning_item_reviewed'
));

CREATE TABLE IF NOT EXISTS v3.qc_planning_lists (
  facility_id uuid NOT NULL REFERENCES v3.facility_scope(facility_id) ON DELETE RESTRICT,
  list_id uuid NOT NULL,
  production_date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('label', 'date-code')),
  revision bigint NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 1000 AND notes !~ '[[:cntrl:]]'),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  updated_by uuid NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (facility_id, list_id),
  CHECK (updated_at >= created_at)
);
CREATE INDEX IF NOT EXISTS qc_planning_lists_date_idx
  ON v3.qc_planning_lists(facility_id, production_date, kind, list_id);

CREATE TABLE IF NOT EXISTS v3.qc_planning_items (
  facility_id uuid NOT NULL,
  list_id uuid NOT NULL,
  item_id uuid NOT NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 199),
  active boolean NOT NULL DEFAULT true,
  source_kind text NOT NULL CHECK (source_kind IN ('applied-recipe', 'committed-import')),
  schedule_run_id uuid,
  recipe_code text,
  import_id uuid,
  source_label text NOT NULL CHECK (length(source_label) BETWEEN 1 AND 500 AND source_label !~ '[[:cntrl:]]'),
  source_count integer CHECK (source_count BETWEEN 0 AND 2000),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 1000 AND notes !~ '[[:cntrl:]]'),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (facility_id, list_id, item_id),
  FOREIGN KEY (facility_id, list_id)
    REFERENCES v3.qc_planning_lists(facility_id, list_id) ON DELETE RESTRICT,
  CHECK (
    (source_kind = 'applied-recipe' AND schedule_run_id IS NOT NULL
      AND recipe_code IS NOT NULL AND import_id IS NULL AND source_count IS NULL)
    OR (source_kind = 'committed-import' AND schedule_run_id IS NULL
      AND recipe_code IS NULL AND import_id IS NOT NULL AND source_count IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS qc_planning_items_position_idx
  ON v3.qc_planning_items(facility_id, list_id, active, position, item_id);

CREATE TABLE IF NOT EXISTS v3.qc_planning_review_history (
  facility_id uuid NOT NULL,
  list_id uuid NOT NULL,
  item_id uuid NOT NULL,
  review_revision bigint NOT NULL CHECK (review_revision BETWEEN 1 AND 9007199254740991),
  state text NOT NULL CHECK (state IN ('pending', 'reviewed', 'needs-attention')),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 1000 AND notes !~ '[[:cntrl:]]'),
  actor_id uuid NOT NULL,
  reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (facility_id, list_id, item_id, review_revision),
  FOREIGN KEY (facility_id, list_id, item_id)
    REFERENCES v3.qc_planning_items(facility_id, list_id, item_id) ON DELETE RESTRICT
);
DROP TRIGGER IF EXISTS qc_planning_review_history_append_only ON v3.qc_planning_review_history;
CREATE TRIGGER qc_planning_review_history_append_only
  BEFORE UPDATE OR DELETE ON v3.qc_planning_review_history
  FOR EACH ROW EXECUTE FUNCTION v3.reject_immutable_row_mutation();

CREATE OR REPLACE FUNCTION v3.qc_planning_review_json(p_review v3.qc_planning_review_history)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT jsonb_build_object(
    'revision', p_review.review_revision,
    'state', p_review.state,
    'notes', p_review.notes,
    'actorId', p_review.actor_id,
    'reviewedAt', to_char(p_review.reviewed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
$$;

CREATE OR REPLACE FUNCTION v3.qc_planning_item_json(p_item v3.qc_planning_items)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
  SELECT jsonb_build_object(
    'itemId', p_item.item_id,
    'position', p_item.position,
    'active', p_item.active,
    'sourceKind', p_item.source_kind,
    'scheduleRunId', p_item.schedule_run_id,
    'recipeCode', p_item.recipe_code,
    'importId', p_item.import_id,
    'sourceLabel', p_item.source_label,
    'sourceCount', p_item.source_count,
    'notes', p_item.notes,
    'currentReview', (
      SELECT v3.qc_planning_review_json(h)
      FROM v3.qc_planning_review_history h
      WHERE h.facility_id = p_item.facility_id AND h.list_id = p_item.list_id
        AND h.item_id = p_item.item_id
      ORDER BY h.review_revision DESC LIMIT 1
    ),
    'reviews', COALESCE((
      SELECT jsonb_agg(v3.qc_planning_review_json(h) ORDER BY h.review_revision DESC)
      FROM v3.qc_planning_review_history h
      WHERE h.facility_id = p_item.facility_id AND h.list_id = p_item.list_id
        AND h.item_id = p_item.item_id
    ), '[]'::jsonb)
  )
$$;

CREATE OR REPLACE FUNCTION v3.qc_planning_list_json(p_list v3.qc_planning_lists)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
  SELECT jsonb_build_object(
    'listId', p_list.list_id,
    'productionDate', p_list.production_date,
    'kind', p_list.kind,
    'revision', p_list.revision,
    'notes', p_list.notes,
    'createdBy', p_list.created_by,
    'createdAt', to_char(p_list.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'updatedBy', p_list.updated_by,
    'updatedAt', to_char(p_list.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'items', COALESCE((
      SELECT jsonb_agg(v3.qc_planning_item_json(i) ORDER BY i.active DESC, i.position, i.item_id)
      FROM v3.qc_planning_items i
      WHERE i.facility_id = p_list.facility_id AND i.list_id = p_list.list_id
    ), '[]'::jsonb)
  )
$$;

CREATE OR REPLACE FUNCTION v3.qc_planning_sources(p_facility_id uuid, p_production_date date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_schedule v3.production_schedules%ROWTYPE;
  v_runs jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v_schedule FROM v3.production_schedules
    WHERE facility_id = p_facility_id AND production_date = p_production_date;
  IF FOUND THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'runId', planned.value->>'id',
      'productCode', planned.value->>'productCode',
      'productionSetupCode', planned.value->>'productionSetupCode',
      'targetCases', planned.value->'targetCases',
      'recipes', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('code', recipe.code, 'name', recipe.name)
          ORDER BY requested.ordinality)
        FROM jsonb_array_elements_text(setup.data->'recipe_codes') WITH ORDINALITY AS requested(code, ordinality)
        JOIN v3.master_records recipe
          ON recipe.facility_id = p_facility_id AND recipe.kind = 'recipes'
         AND lower(recipe.code) = lower(requested.code)
      ), '[]'::jsonb)
    ) ORDER BY planned.ordinality), '[]'::jsonb)
    INTO v_runs
    FROM jsonb_array_elements(v_schedule.plan->'runs') WITH ORDINALITY AS planned(value, ordinality)
    JOIN v3.master_records setup
      ON setup.facility_id = p_facility_id AND setup.kind = 'production-setups'
     AND lower(setup.code) = lower(planned.value->>'productionSetupCode')
     AND lower(setup.product_code) = lower(planned.value->>'productCode');
  END IF;
  RETURN jsonb_build_object(
    'schedule', jsonb_build_object(
      'revision', COALESCE(v_schedule.revision, 0),
      'runs', v_runs
    ),
    'committedImports', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'importId', source.import_id,
        'fileName', source.file_name,
        'rowCount', source.row_count,
        'status', source.status,
        'createdAt', to_char(source.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      ) ORDER BY source.created_at DESC, source.import_id DESC)
      FROM (
        SELECT i.import_id, i.source->>'fileName' AS file_name, d.status, i.created_at,
          (SELECT count(*)::integer FROM jsonb_array_elements(i.runs) AS imported(value)
            WHERE imported.value->>'date' = p_production_date::text) AS row_count
        FROM v3.schedule_imports i
        JOIN v3.schedule_import_dates d
          ON d.facility_id = i.facility_id AND d.import_id = i.import_id
         AND d.production_date = p_production_date
        WHERE i.facility_id = p_facility_id
      ) AS source
    ), '[]'::jsonb)
  );
END
$$;

CREATE OR REPLACE FUNCTION v3.get_qc_planning(p_actor_id uuid, p_production_date date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'record-qc');
  v_facility := v3.account_facility_id();
  IF p_production_date IS NULL THEN
    RAISE EXCEPTION 'QC planning production date is required' USING ERRCODE = '22023';
  END IF;
  RETURN jsonb_build_object('productionDate', p_production_date)
    || v3.qc_planning_sources(v_facility, p_production_date)
    || jsonb_build_object('lists', COALESCE((
      SELECT jsonb_agg(v3.qc_planning_list_json(l) ORDER BY l.kind, l.created_at, l.list_id)
      FROM v3.qc_planning_lists l
      WHERE l.facility_id = v_facility AND l.production_date = p_production_date
    ), '[]'::jsonb));
END
$$;

CREATE OR REPLACE FUNCTION v3.list_qc_planning_review(
  p_actor_id uuid, p_production_date date, p_kind text, p_state text, p_query text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_list v3.qc_planning_lists%ROWTYPE;
  v_item_row v3.qc_planning_items%ROWTYPE;
  v_item jsonb;
  v_items jsonb := '[]'::jsonb;
  v_state text;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'record-qc');
  v_facility := v3.account_facility_id();
  IF p_production_date IS NULL
     OR (p_kind IS NOT NULL AND p_kind NOT IN ('label', 'date-code'))
     OR (p_state IS NOT NULL AND p_state NOT IN ('pending', 'reviewed', 'needs-attention'))
     OR (p_query IS NOT NULL AND (length(p_query) > 160 OR p_query ~ '[[:cntrl:]]')) THEN
    RAISE EXCEPTION 'Invalid QC planning review filters' USING ERRCODE = '22023';
  END IF;
  FOR v_list IN
    SELECT * FROM v3.qc_planning_lists
    WHERE facility_id = v_facility AND production_date = p_production_date
      AND (p_kind IS NULL OR kind = p_kind)
    ORDER BY kind, created_at, list_id
  LOOP
    FOR v_item_row IN
      SELECT * FROM v3.qc_planning_items
      WHERE facility_id = v_facility AND list_id = v_list.list_id
      ORDER BY active DESC, position, item_id
    LOOP
      v_item := v3.qc_planning_item_json(v_item_row);
      v_state := COALESCE(v_item#>>'{currentReview,state}', 'pending');
      IF (p_state IS NULL OR v_state = p_state)
         AND (p_query IS NULL OR btrim(p_query) = '' OR lower(v_item::text || ' ' || v_list.notes)
           LIKE '%' || lower(btrim(p_query)) || '%') THEN
        v_items := v_items || jsonb_build_array(v_item || jsonb_build_object(
          'listId', v_list.list_id, 'productionDate', v_list.production_date,
          'kind', v_list.kind, 'listRevision', v_list.revision
        ));
      END IF;
    END LOOP;
  END LOOP;
  RETURN jsonb_build_object('productionDate', p_production_date, 'items', v_items);
END
$$;

CREATE OR REPLACE FUNCTION v3.write_qc_planning_evidence(
  p_facility uuid, p_actor_id uuid, p_request_id text, p_list v3.qc_planning_lists,
  p_item_id uuid, p_kind text, p_action text, p_event_type text, p_details jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_record v3.qc_records%ROWTYPE;
BEGIN
  INSERT INTO v3.qc_records(facility_id, run_id, kind, actor_id, details)
    VALUES (p_facility, NULL, p_kind, p_actor_id, p_details)
    RETURNING * INTO v_record;
  INSERT INTO v3.qc_audit_events(facility_id, actor_id, action, record_id, request_id, changed_fields)
    VALUES (p_facility, p_actor_id, p_action, v_record.record_id, p_request_id,
      CASE WHEN p_item_id IS NULL THEN '["items","notes"]'::jsonb ELSE '["state","notes"]'::jsonb END);
  INSERT INTO v3.qc_outbox_events(facility_id, record_id, qc_sequence, event_type, payload)
    VALUES (p_facility, v_record.record_id, v_record.sequence, p_event_type, jsonb_build_object(
      'recordId', v_record.record_id, 'listId', p_list.list_id, 'itemId', p_item_id,
      'revision', p_list.revision));
END
$$;

CREATE OR REPLACE FUNCTION v3.save_qc_planning_list(
  p_actor_id uuid, p_request_id text, p_request_hash text,
  p_list_id uuid, p_expected_revision bigint, p_details jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_replay jsonb;
  v_existing v3.qc_planning_lists%ROWTYPE;
  v_existing_item v3.qc_planning_items%ROWTYPE;
  v_list v3.qc_planning_lists%ROWTYPE;
  v_item jsonb;
  v_run jsonb;
  v_recipe jsonb;
  v_import jsonb;
  v_sources jsonb;
  v_label text;
  v_count integer;
  v_position integer := 0;
  v_seen_item text[] := ARRAY[]::text[];
  v_seen_source text[] := ARRAY[]::text[];
  v_source_key text;
  v_now timestamptz := clock_timestamp();
  v_response jsonb;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'manage-qc');
  v_facility := v3.account_facility_id();
  IF p_list_id IS NULL OR p_expected_revision IS NULL
     OR p_expected_revision < 0 OR p_expected_revision > 9007199254740991
     OR jsonb_typeof(p_details) IS DISTINCT FROM 'object'
     OR p_details - ARRAY['productionDate','kind','notes','items'] <> '{}'::jsonb
     OR NOT (p_details ?& ARRAY['productionDate','kind','notes','items'])
     OR jsonb_typeof(p_details->'productionDate') IS DISTINCT FROM 'string'
     OR (p_details->>'productionDate') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     OR jsonb_typeof(p_details->'kind') IS DISTINCT FROM 'string'
     OR p_details->>'kind' NOT IN ('label','date-code')
     OR jsonb_typeof(p_details->'notes') IS DISTINCT FROM 'string'
     OR length(p_details->>'notes') > 1000 OR p_details->>'notes' ~ '[[:cntrl:]]'
     OR p_details->>'notes' <> btrim(normalize(p_details->>'notes', NFC))
     OR jsonb_typeof(p_details->'items') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_details->'items') > 200 THEN
    RAISE EXCEPTION 'Invalid QC planning list request' USING ERRCODE = '22023';
  END IF;
  v_replay := v3.qc_replay(p_actor_id, p_request_id, p_request_hash);
  IF v_replay IS NOT NULL THEN RETURN v_replay; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility::text || ':qc-planning:' || p_list_id::text, 0));
  SELECT * INTO v_existing FROM v3.qc_planning_lists
    WHERE facility_id = v_facility AND list_id = p_list_id FOR UPDATE;
  IF (NOT FOUND AND p_expected_revision <> 0) OR (FOUND AND (
    v_existing.revision <> p_expected_revision
    OR v_existing.production_date <> (p_details->>'productionDate')::date
    OR v_existing.kind <> p_details->>'kind')) THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'replayed', false,
      'list', CASE WHEN FOUND THEN v3.qc_planning_list_json(v_existing) ELSE NULL END);
  END IF;

  IF v_existing.list_id IS NULL THEN
    INSERT INTO v3.qc_planning_lists(
      facility_id, list_id, production_date, kind, revision, notes,
      created_by, created_at, updated_by, updated_at
    ) VALUES (
      v_facility, p_list_id, (p_details->>'productionDate')::date, p_details->>'kind', 1,
      p_details->>'notes', p_actor_id, v_now, p_actor_id, v_now
    ) RETURNING * INTO v_list;
  ELSE
    UPDATE v3.qc_planning_lists SET revision = revision + 1, notes = p_details->>'notes',
      updated_by = p_actor_id, updated_at = v_now
    WHERE facility_id = v_facility AND list_id = p_list_id
    RETURNING * INTO v_list;
  END IF;
  UPDATE v3.qc_planning_items SET active = false, updated_at = v_now
    WHERE facility_id = v_facility AND list_id = p_list_id;

  v_sources := v3.qc_planning_sources(v_facility, (p_details->>'productionDate')::date);
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_details->'items') LOOP
    v_run := NULL;
    v_recipe := NULL;
    v_import := NULL;
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object'
       OR v_item - ARRAY['itemId','sourceKind','scheduleRunId','recipeCode','importId','notes'] <> '{}'::jsonb
       OR NOT (v_item ?& ARRAY['itemId','sourceKind','scheduleRunId','recipeCode','importId','notes'])
       OR jsonb_typeof(v_item->'itemId') IS DISTINCT FROM 'string'
       OR (v_item->>'itemId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       OR jsonb_typeof(v_item->'sourceKind') IS DISTINCT FROM 'string'
       OR v_item->>'sourceKind' NOT IN ('applied-recipe','committed-import')
       OR jsonb_typeof(v_item->'notes') IS DISTINCT FROM 'string'
       OR length(v_item->>'notes') > 1000 OR v_item->>'notes' ~ '[[:cntrl:]]'
       OR v_item->>'notes' <> btrim(normalize(v_item->>'notes', NFC))
       OR (v_item->'scheduleRunId' <> 'null'::jsonb AND (jsonb_typeof(v_item->'scheduleRunId') IS DISTINCT FROM 'string'
         OR (v_item->>'scheduleRunId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))
       OR (v_item->'importId' <> 'null'::jsonb AND (jsonb_typeof(v_item->'importId') IS DISTINCT FROM 'string'
         OR (v_item->>'importId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))
       OR (v_item->'recipeCode' <> 'null'::jsonb AND (jsonb_typeof(v_item->'recipeCode') IS DISTINCT FROM 'string'
         OR length(v_item->>'recipeCode') NOT BETWEEN 1 AND 80)) THEN
      RAISE EXCEPTION 'Invalid QC planning item' USING ERRCODE = '22023';
    END IF;
    IF v_item->>'itemId' = ANY(v_seen_item) THEN
      RAISE EXCEPTION 'Duplicate QC planning item' USING ERRCODE = '22023';
    END IF;
    v_seen_item := array_append(v_seen_item, v_item->>'itemId');
    v_label := NULL;
    v_count := NULL;
    IF v_item->>'sourceKind' = 'applied-recipe' THEN
      IF v_item->'scheduleRunId' = 'null'::jsonb OR v_item->'recipeCode' = 'null'::jsonb
         OR v_item->'importId' <> 'null'::jsonb THEN
        RAISE EXCEPTION 'Invalid applied-recipe QC planning link' USING ERRCODE = '22023';
      END IF;
      SELECT value INTO v_run FROM jsonb_array_elements(v_sources#>'{schedule,runs}')
        WHERE lower(value->>'runId') = lower(v_item->>'scheduleRunId');
      SELECT value INTO v_recipe FROM jsonb_array_elements(COALESCE(v_run->'recipes', '[]'::jsonb))
        WHERE lower(value->>'code') = lower(v_item->>'recipeCode');
      IF v_run IS NULL OR v_recipe IS NULL THEN
        RAISE EXCEPTION 'Applied recipe is not available on this production date' USING ERRCODE = '22023';
      END IF;
      v_label := (v_run->>'productCode') || ' · ' || (v_run->>'productionSetupCode') || ' · '
        || (v_recipe->>'code') || ' — ' || (v_recipe->>'name');
      v_source_key := 'applied:' || lower(v_item->>'scheduleRunId') || ':' || lower(v_item->>'recipeCode');
    ELSE
      IF v_item->'importId' = 'null'::jsonb OR v_item->'scheduleRunId' <> 'null'::jsonb
         OR v_item->'recipeCode' <> 'null'::jsonb THEN
        RAISE EXCEPTION 'Invalid committed-import QC planning link' USING ERRCODE = '22023';
      END IF;
      SELECT value INTO v_import FROM jsonb_array_elements(v_sources->'committedImports')
        WHERE lower(value->>'importId') = lower(v_item->>'importId');
      IF v_import IS NULL THEN
        RAISE EXCEPTION 'Committed import is not available on this production date' USING ERRCODE = '22023';
      END IF;
      v_count := (v_import->>'rowCount')::integer;
      v_label := COALESCE(NULLIF(v_import->>'fileName', ''), 'Committed schedule import')
        || ' · ' || v_count || ' scheduled runs · ' || (v_import->>'status');
      v_source_key := 'import:' || lower(v_item->>'importId');
    END IF;
    IF v_source_key = ANY(v_seen_source) THEN
      RAISE EXCEPTION 'Duplicate QC planning source' USING ERRCODE = '22023';
    END IF;
    v_seen_source := array_append(v_seen_source, v_source_key);
    SELECT * INTO v_existing_item FROM v3.qc_planning_items
      WHERE facility_id = v_facility AND list_id = p_list_id AND item_id = (v_item->>'itemId')::uuid;
    IF FOUND AND (v_existing_item.source_kind <> v_item->>'sourceKind'
      OR v_existing_item.schedule_run_id IS DISTINCT FROM
        CASE WHEN v_item->'scheduleRunId' = 'null'::jsonb THEN NULL ELSE (v_item->>'scheduleRunId')::uuid END
      OR lower(v_existing_item.recipe_code) IS DISTINCT FROM lower(v_item->>'recipeCode')
      OR v_existing_item.import_id IS DISTINCT FROM
        CASE WHEN v_item->'importId' = 'null'::jsonb THEN NULL ELSE (v_item->>'importId')::uuid END) THEN
      RAISE EXCEPTION 'A QC planning item cannot change source identity' USING ERRCODE = '22023';
    END IF;
    INSERT INTO v3.qc_planning_items(
      facility_id, list_id, item_id, position, active, source_kind,
      schedule_run_id, recipe_code, import_id, source_label, source_count, notes, created_at, updated_at
    ) VALUES (
      v_facility, p_list_id, (v_item->>'itemId')::uuid, v_position, true, v_item->>'sourceKind',
      CASE WHEN v_item->'scheduleRunId' = 'null'::jsonb THEN NULL ELSE (v_item->>'scheduleRunId')::uuid END,
      v_item->>'recipeCode',
      CASE WHEN v_item->'importId' = 'null'::jsonb THEN NULL ELSE (v_item->>'importId')::uuid END,
      v_label, v_count, v_item->>'notes', v_now, v_now
    )
    ON CONFLICT (facility_id, list_id, item_id) DO UPDATE SET
      position = EXCLUDED.position, active = true, source_label = EXCLUDED.source_label,
      source_count = EXCLUDED.source_count, notes = EXCLUDED.notes, updated_at = EXCLUDED.updated_at;
    v_position := v_position + 1;
  END LOOP;

  PERFORM v3.write_qc_planning_evidence(v_facility, p_actor_id, p_request_id, v_list,
    NULL, 'planning-list-saved', 'planning-list-saved', 'qc.planning_list_saved',
    jsonb_build_object('listId', p_list_id, 'listRevision', v_list.revision,
      'activeItemCount', jsonb_array_length(p_details->'items')));
  v_response := jsonb_build_object('outcome', 'accepted', 'replayed', false,
    'list', v3.qc_planning_list_json(v_list));
  INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (v_facility, p_actor_id, p_request_id, p_request_hash, v_response);
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION v3.review_qc_planning_item(
  p_actor_id uuid, p_request_id text, p_request_hash text,
  p_list_id uuid, p_item_id uuid, p_expected_revision bigint, p_details jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_facility uuid;
  v_replay jsonb;
  v_existing v3.qc_planning_lists%ROWTYPE;
  v_item v3.qc_planning_items%ROWTYPE;
  v_list v3.qc_planning_lists%ROWTYPE;
  v_latest v3.qc_planning_review_history%ROWTYPE;
  v_review_revision bigint;
  v_now timestamptz := clock_timestamp();
  v_response jsonb;
BEGIN
  PERFORM v3.account_authorize(p_actor_id, 'manage-qc');
  v_facility := v3.account_facility_id();
  IF p_list_id IS NULL OR p_item_id IS NULL OR p_expected_revision IS NULL
     OR p_expected_revision < 1 OR p_expected_revision > 9007199254740991
     OR jsonb_typeof(p_details) IS DISTINCT FROM 'object'
     OR p_details - ARRAY['state','notes'] <> '{}'::jsonb
     OR NOT (p_details ?& ARRAY['state','notes'])
     OR jsonb_typeof(p_details->'state') IS DISTINCT FROM 'string'
     OR p_details->>'state' NOT IN ('pending','reviewed','needs-attention')
     OR jsonb_typeof(p_details->'notes') IS DISTINCT FROM 'string'
     OR length(p_details->>'notes') > 1000 OR p_details->>'notes' ~ '[[:cntrl:]]'
     OR p_details->>'notes' <> btrim(normalize(p_details->>'notes', NFC)) THEN
    RAISE EXCEPTION 'Invalid QC planning review request' USING ERRCODE = '22023';
  END IF;
  v_replay := v3.qc_replay(p_actor_id, p_request_id, p_request_hash);
  IF v_replay IS NOT NULL THEN RETURN v_replay; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility::text || ':qc-planning:' || p_list_id::text, 0));
  SELECT * INTO v_existing FROM v3.qc_planning_lists
    WHERE facility_id = v_facility AND list_id = p_list_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'QC planning list not found' USING ERRCODE = 'P0002'; END IF;
  IF v_existing.revision <> p_expected_revision THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'replayed', false,
      'list', v3.qc_planning_list_json(v_existing));
  END IF;
  SELECT * INTO v_item FROM v3.qc_planning_items
    WHERE facility_id = v_facility AND list_id = p_list_id AND item_id = p_item_id AND active
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'QC planning item not found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO v_latest FROM v3.qc_planning_review_history
    WHERE facility_id = v_facility AND list_id = p_list_id AND item_id = p_item_id
    ORDER BY review_revision DESC LIMIT 1;
  IF FOUND AND v_latest.state = p_details->>'state' AND v_latest.notes = p_details->>'notes' THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'replayed', false,
      'list', v3.qc_planning_list_json(v_existing));
  END IF;
  UPDATE v3.qc_planning_lists SET revision = revision + 1, updated_by = p_actor_id, updated_at = v_now
    WHERE facility_id = v_facility AND list_id = p_list_id
    RETURNING * INTO v_list;
  v_review_revision := COALESCE(v_latest.review_revision, 0) + 1;
  INSERT INTO v3.qc_planning_review_history(
    facility_id, list_id, item_id, review_revision, state, notes, actor_id, reviewed_at
  ) VALUES (
    v_facility, p_list_id, p_item_id, v_review_revision,
    p_details->>'state', p_details->>'notes', p_actor_id, v_now
  );
  PERFORM v3.write_qc_planning_evidence(v_facility, p_actor_id, p_request_id, v_list,
    p_item_id, 'planning-item-reviewed', 'planning-item-reviewed', 'qc.planning_item_reviewed',
    jsonb_build_object('listId', p_list_id, 'itemId', p_item_id, 'listRevision', v_list.revision,
      'reviewRevision', v_review_revision, 'state', p_details->>'state'));
  v_response := jsonb_build_object('outcome', 'accepted', 'replayed', false,
    'list', v3.qc_planning_list_json(v_list));
  INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (v_facility, p_actor_id, p_request_id, p_request_hash, v_response);
  RETURN v_response;
END
$$;

GRANT EXECUTE ON FUNCTION v3.get_qc_planning(uuid, date) TO v3_api_test;
GRANT EXECUTE ON FUNCTION v3.list_qc_planning_review(uuid, date, text, text, text) TO v3_api_test;
GRANT EXECUTE ON FUNCTION v3.save_qc_planning_list(uuid, text, text, uuid, bigint, jsonb) TO v3_api_test;
GRANT EXECUTE ON FUNCTION v3.review_qc_planning_item(uuid, text, text, uuid, uuid, bigint, jsonb) TO v3_api_test;

COMMIT;
