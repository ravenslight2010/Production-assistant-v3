-- Schedule QA support: catalog allergen/die exposure + display reorder command.
--
-- Slice 5 (schedule QA + reorder) extends two db/0009 functions in place:
--
--   1. list_schedule_run_templates surfaces data.values.allergen and
--      data.values.dieType alongside the existing numeric projections. The
--      SchedulePage QA panel resolves planned runs onto their templates and
--      computes allergen-sequence warnings and brand/die changeovers; without
--      these fields the metrics silently degrade to "no allergen, no die".
--   2. apply_production_schedule_command learns a 'reorder' command:
--      { type: 'reorder', order: [runId, ...] }. The listed run ids come first
--      in the given order; runs not listed keep their relative position after
--      the ordered ones (v1 applyScheduleOrder parity). Listed ids must be
--      strings naming planned runs on this date with no duplicates, and the
--      list cannot be longer than the schedule. Breaks are untouched — the
--      command is display-oriented, exactly like move/swap.
--
-- Both functions keep their signatures and receipts; no table changes.
-- CREATE OR REPLACE preserves existing grants (0027 default privileges
-- continue to cover the runtime role). The harness-role grants are re-asserted
-- in db/run-local-tests.sh next to the other per-slice grants.

BEGIN;

CREATE OR REPLACE FUNCTION v3.apply_production_schedule_command(
  p_facility_id uuid,
  p_actor_id uuid,
  p_date date,
  p_request_id text,
  p_request_hash text,
  p_expected_revision bigint,
  p_command jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_receipt v3.production_schedule_receipts%ROWTYPE;
  v_current v3.production_schedules%ROWTYPE;
  v_runs jsonb;
  v_breaks jsonb;
  v_new_runs jsonb;
  v_start text;
  v_next_runs jsonb;
  v_run jsonb;
  v_target_index integer;
  v_first_index integer;
  v_second_index integer;
  v_original jsonb;
  v_now timestamptz := clock_timestamp();
  v_revision bigint;
  v_response jsonb;
  v_type text;
BEGIN
  IF p_facility_id IS NULL OR p_actor_id IS NULL OR p_date IS NULL
     OR p_expected_revision IS NULL OR p_expected_revision < 0 OR p_expected_revision > 9007199254740991
     OR p_request_id IS NULL OR length(btrim(p_request_id)) NOT BETWEEN 1 AND 200
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR jsonb_typeof(p_command) IS DISTINCT FROM 'object'
     OR NOT EXISTS (SELECT 1 FROM v3.facility_scope WHERE singleton AND facility_id = p_facility_id) THEN
    RAISE EXCEPTION 'Invalid production schedule command' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_facility_id::text || ':' || p_date::text, 0));
  SELECT * INTO v_receipt FROM v3.production_schedule_receipts
    WHERE facility_id = p_facility_id AND actor_id = p_actor_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_receipt.request_hash <> p_request_hash THEN
      RAISE EXCEPTION 'Schedule request ID was reused with different details' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object(
      'outcome', 'accepted', 'replayed', true,
      'schedule', v3.get_production_schedule(p_facility_id, p_date)
    );
  END IF;
  SELECT * INTO v_current FROM v3.production_schedules
    WHERE facility_id = p_facility_id AND production_date = p_date FOR UPDATE;
  IF FOUND THEN
    v_revision := v_current.revision;
    v_runs := v_current.plan->'runs';
    v_breaks := v_current.plan->'breaks';
    v_start := v_current.plan->>'productionStartTime';
  ELSE
    v_revision := 0;
    v_runs := '[]'::jsonb;
    v_breaks := jsonb_build_array(
      jsonb_build_object('slot',1,'enabled',false,'runId',NULL),
      jsonb_build_object('slot',2,'enabled',false,'runId',NULL),
      jsonb_build_object('slot',3,'enabled',false,'runId',NULL)
    );
    v_start := v3.schedule_default_start_time(p_facility_id);
  END IF;
  IF v_revision <> p_expected_revision THEN
    RETURN jsonb_build_object(
      'outcome', 'conflict', 'replayed', false,
      'schedule', v3.get_production_schedule(p_facility_id, p_date)
    );
  END IF;
  v_type := p_command->>'type';
  IF v_type = 'add' THEN
    IF (p_command - ARRAY['type','run']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','run'])
       OR jsonb_array_length(v_runs) >= 100 THEN
      RAISE EXCEPTION 'Invalid schedule addition' USING ERRCODE = '22023';
    END IF;
    v_runs := v_runs || jsonb_build_array(p_command->'run');
  ELSIF v_type = 'update' THEN
    IF (p_command - ARRAY['type','runId','changes']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','runId','changes'])
       OR jsonb_typeof(p_command->'changes') IS DISTINCT FROM 'object'
       OR ((p_command->'changes') - ARRAY['productCode','productionSetupCode','runTemplateCode','targetCases','notes']) <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Invalid planned-run update' USING ERRCODE = '22023';
    END IF;
    SELECT ordinality::integer - 1 INTO v_target_index
      FROM jsonb_array_elements(v_runs) WITH ORDINALITY AS item(value, ordinality)
      WHERE value->>'id' = p_command->>'runId';
    IF v_target_index IS NULL THEN RAISE EXCEPTION 'Planned run no longer exists' USING ERRCODE = 'P0002'; END IF;
    v_original := v_runs->v_target_index;
    v_runs := jsonb_set(v_runs, ARRAY[v_target_index::text], v_original || (p_command->'changes'), false);
  ELSIF v_type = 'remove' THEN
    IF (p_command - ARRAY['type','runId']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','runId']) THEN
      RAISE EXCEPTION 'Invalid planned-run removal' USING ERRCODE = '22023';
    END IF;
    SELECT ordinality::integer - 1 INTO v_target_index
      FROM jsonb_array_elements(v_runs) WITH ORDINALITY AS item(value, ordinality)
      WHERE value->>'id' = p_command->>'runId';
    IF v_target_index IS NULL THEN RAISE EXCEPTION 'Planned run no longer exists' USING ERRCODE = 'P0002'; END IF;
    v_runs := v_runs - v_target_index;
    SELECT COALESCE(jsonb_agg(
      CASE WHEN value->>'runId' = p_command->>'runId'
        THEN jsonb_set(value, '{runId}', 'null'::jsonb, false) ELSE value END
      ORDER BY ordinality
    ), '[]'::jsonb) INTO v_breaks
      FROM jsonb_array_elements(v_breaks) WITH ORDINALITY AS item(value, ordinality);
  ELSIF v_type = 'move' THEN
    IF (p_command - ARRAY['type','runId','toIndex']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','runId','toIndex'])
       OR jsonb_typeof(p_command->'toIndex') IS DISTINCT FROM 'number'
       OR (p_command->>'toIndex') !~ '^[0-9]{1,2}$' THEN
      RAISE EXCEPTION 'Invalid planned-run move' USING ERRCODE = '22023';
    END IF;
    SELECT ordinality::integer - 1, value INTO v_target_index, v_run
      FROM jsonb_array_elements(v_runs) WITH ORDINALITY AS item(value, ordinality)
      WHERE value->>'id' = p_command->>'runId';
    IF v_target_index IS NULL THEN RAISE EXCEPTION 'Planned run no longer exists' USING ERRCODE = 'P0002'; END IF;
    IF (p_command->>'toIndex')::integer >= jsonb_array_length(v_runs) THEN
      RAISE EXCEPTION 'Planned-run position is invalid' USING ERRCODE = '22023';
    END IF;
    v_runs := v_runs - v_target_index;
    v_runs := jsonb_insert(v_runs, ARRAY[(p_command->>'toIndex')], v_run, false);
  ELSIF v_type = 'reorder' THEN
    IF (p_command - ARRAY['type','order']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','order'])
       OR jsonb_typeof(p_command->'order') IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_command->'order') > jsonb_array_length(v_runs) THEN
      RAISE EXCEPTION 'Invalid schedule reorder' USING ERRCODE = '22023';
    END IF;
    -- Every listed id must be a string naming a planned run on this schedule,
    -- with no duplicates. Runs not listed keep their relative position after
    -- the ordered ones (display-oriented reorder, v1 applyScheduleOrder).
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(p_command->'order') AS listed(value)
      WHERE jsonb_typeof(listed.value) IS DISTINCT FROM 'string'
         OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_runs) AS existing(value)
                        WHERE existing.value->>'id' = listed.value#>>'{}')
    ) THEN
      RAISE EXCEPTION 'Invalid schedule reorder' USING ERRCODE = '22023';
    END IF;
    IF (SELECT count(*) FROM jsonb_array_elements(p_command->'order') AS listed(value))
       <> (SELECT count(DISTINCT listed.value) FROM jsonb_array_elements(p_command->'order') AS listed(value)) THEN
      RAISE EXCEPTION 'Invalid schedule reorder' USING ERRCODE = '22023';
    END IF;
    v_new_runs := '[]'::jsonb;
    FOR v_run IN SELECT value FROM jsonb_array_elements(p_command->'order') LOOP
      SELECT existing.value INTO v_original FROM jsonb_array_elements(v_runs) AS existing(value)
        WHERE existing.value->>'id' = (v_run)#>>'{}';
      v_new_runs := v_new_runs || jsonb_build_array(v_original);
    END LOOP;
    FOR v_run IN SELECT value FROM jsonb_array_elements(v_runs) LOOP
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_command->'order') AS listed(value)
                     WHERE listed.value = (v_run)->'id') THEN
        v_new_runs := v_new_runs || jsonb_build_array(v_run);
      END IF;
    END LOOP;
    v_runs := v_new_runs;
  ELSIF v_type = 'swap' THEN
    IF (p_command - ARRAY['type','firstRunId','secondRunId']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','firstRunId','secondRunId'])
       OR p_command->>'firstRunId' = p_command->>'secondRunId' THEN
      RAISE EXCEPTION 'Invalid planned-run swap' USING ERRCODE = '22023';
    END IF;
    SELECT ordinality::integer - 1 INTO v_first_index FROM jsonb_array_elements(v_runs)
      WITH ORDINALITY AS item(value, ordinality) WHERE value->>'id' = p_command->>'firstRunId';
    SELECT ordinality::integer - 1 INTO v_second_index FROM jsonb_array_elements(v_runs)
      WITH ORDINALITY AS item(value, ordinality) WHERE value->>'id' = p_command->>'secondRunId';
    IF v_first_index IS NULL OR v_second_index IS NULL THEN
      RAISE EXCEPTION 'A planned run no longer exists' USING ERRCODE = 'P0002';
    END IF;
    v_original := v_runs->v_first_index;
    v_runs := jsonb_set(v_runs, ARRAY[v_first_index::text], v_runs->v_second_index, false);
    v_runs := jsonb_set(v_runs, ARRAY[v_second_index::text], v_original, false);
  ELSIF v_type = 'breaks' THEN
    IF (p_command - ARRAY['type','breaks']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','breaks']) THEN
      RAISE EXCEPTION 'Invalid schedule breaks' USING ERRCODE = '22023';
    END IF;
    v_breaks := p_command->'breaks';
  ELSIF v_type = 'merge-import' THEN
    IF (p_command - ARRAY['type','runs']) <> '{}'::jsonb
       OR NOT (p_command ?& ARRAY['type','runs'])
       OR jsonb_typeof(p_command->'runs') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Invalid reviewed schedule import' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_command->'runs') > 100 THEN
      RAISE EXCEPTION 'Invalid reviewed schedule import' USING ERRCODE = '22023';
    END IF;
    FOR v_run IN SELECT value FROM jsonb_array_elements(p_command->'runs') LOOP
      SELECT ordinality::integer - 1 INTO v_target_index
        FROM jsonb_array_elements(v_runs) WITH ORDINALITY AS item(value, ordinality)
        WHERE value->>'id' = v_run->>'id';
      IF v_target_index IS NULL THEN
        IF jsonb_array_length(v_runs) >= 100 THEN
          RAISE EXCEPTION 'The schedule cannot contain more than 100 planned runs' USING ERRCODE = '22023';
        END IF;
        v_runs := v_runs || jsonb_build_array(v_run);
      ELSE
        v_runs := jsonb_set(v_runs, ARRAY[v_target_index::text], v_run, false);
      END IF;
    END LOOP;
  ELSE
    RAISE EXCEPTION 'Unsupported production schedule command' USING ERRCODE = '22023';
  END IF;
  IF NOT v3.validate_production_schedule_runs(p_facility_id, v_runs)
     OR NOT v3.validate_production_schedule_breaks(v_runs, v_breaks) THEN
    RAISE EXCEPTION 'Schedule references or values are invalid' USING ERRCODE = '22023';
  END IF;
  IF v_start !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN
    RAISE EXCEPTION 'Production start time is invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO v3.production_schedules(
    facility_id, production_date, revision, plan, time_zone, updated_by, updated_at
  ) VALUES (
    p_facility_id, p_date, v_revision + 1,
    jsonb_build_object('productionStartTime',v_start,'runs',v_runs,'breaks',v_breaks),
    'America/Chicago', p_actor_id, v_now
  )
  ON CONFLICT (facility_id, production_date) DO UPDATE
    SET revision = EXCLUDED.revision,
        plan = EXCLUDED.plan,
        time_zone = EXCLUDED.time_zone,
        updated_by = EXCLUDED.updated_by,
        updated_at = EXCLUDED.updated_at;
  v_response := jsonb_build_object(
    'outcome', 'accepted', 'replayed', false,
    'schedule', v3.get_production_schedule(p_facility_id, p_date)
  );
  INSERT INTO v3.production_schedule_receipts(
    facility_id, actor_id, request_id, request_hash, response, created_at
  ) VALUES (
    p_facility_id, p_actor_id, p_request_id, p_request_hash,
    jsonb_build_object('outcome', 'accepted'), v_now
  );
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION v3.list_schedule_run_templates(p_facility_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
BEGIN
  IF p_facility_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM v3.facility_scope WHERE singleton AND facility_id = p_facility_id) THEN
    RAISE EXCEPTION 'Invalid production schedule scope' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'code', code, 'name', name, 'brand', data->'brand', 'flavor', data->'flavor',
      'values', jsonb_strip_nulls(jsonb_build_object(
        'pizzasPerCase', data->'values'->'pizzasPerCase',
        'crustsPerCycle', data->'values'->'crustsPerCycle',
        'cycleSpeed', data->'values'->'cycleSpeed',
        'speedAdjustment', data->'values'->'speedAdjustment',
        'freezerTime', data->'values'->'freezerTime',
        'allergen', data->'values'->'allergen',
        'dieType', data->'values'->'dieType'
      ))
    ) ORDER BY lower(name), code)
    FROM v3.setup_run_template_records
    WHERE facility_id = p_facility_id
  ), '[]'::jsonb);
END
$$;

COMMIT;
