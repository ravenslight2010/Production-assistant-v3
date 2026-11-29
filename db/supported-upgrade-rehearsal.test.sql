BEGIN;

CREATE TEMP TABLE v3_upgrade_context (facility_id uuid NOT NULL);
INSERT INTO v3_upgrade_context
SELECT facility_id FROM v3.facility_scope WHERE singleton;
GRANT SELECT ON v3_upgrade_context TO v3_api_test;

DO $$
DECLARE
  v_facility uuid;
  v_schedule v3.production_schedules%ROWTYPE;
  v_expected_plan jsonb := '{"productionStartTime":"05:45","runs":[],"breaks":[{"slot":1,"enabled":true,"runId":null},{"slot":2,"enabled":false,"runId":null},{"slot":3,"enabled":false,"runId":null}]}'::jsonb;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3_upgrade_context;
  SELECT * INTO STRICT v_schedule FROM v3.production_schedules
    WHERE facility_id = v_facility AND production_date = DATE '2035-01-05';
  IF v_schedule.revision <> 4 OR v_schedule.plan <> v_expected_plan
     OR v_schedule.updated_by <> '89000000-0000-4000-8000-000000000001'
     OR v_schedule.updated_at <> TIMESTAMPTZ '2026-01-02T03:04:05Z' THEN
    RAISE EXCEPTION 'The 0032 schedule identity or state changed during upgrade.';
  END IF;
  IF NOT v3.validate_production_schedule_runs(v_facility, v_schedule.plan->'runs')
     OR NOT v3.validate_production_schedule_breaks(v_schedule.plan->'runs', v_schedule.plan->'breaks') THEN
    RAISE EXCEPTION 'The preserved previous-boundary schedule is invalid.';
  END IF;
  IF (SELECT count(*) FROM v3.production_schedule_receipts
      WHERE facility_id = v_facility
        AND actor_id = '89000000-0000-4000-8000-000000000001'
        AND request_id = 'schema-0032-reconnect'
        AND request_hash = repeat('a', 64)) <> 1 THEN
    RAISE EXCEPTION 'The previous-boundary command receipt was not preserved exactly once.';
  END IF;
  IF NOT has_function_privilege(
    'v3_api_test',
    'v3.apply_production_schedule_command(uuid,uuid,date,text,text,bigint,jsonb)',
    'EXECUTE'
  ) OR has_table_privilege('v3_api_test', 'v3.production_schedules', 'SELECT') THEN
    RAISE EXCEPTION 'The upgraded schedule boundary has incorrect API privileges.';
  END IF;
END $$;

SET ROLE v3_api_test;
DO $$
DECLARE
  v_facility uuid;
  v_result jsonb;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3_upgrade_context;
  BEGIN
    PERFORM 1 FROM v3.production_schedules LIMIT 1;
    RAISE EXCEPTION 'The restricted API role read schedule storage directly.';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  -- The original response may have been lost before the upgrade. Reconnecting
  -- with the same request identity must replay it without applying it again.
  v_result := v3.apply_production_schedule_command(
    v_facility,
    '89000000-0000-4000-8000-000000000001',
    DATE '2035-01-05',
    'schema-0032-reconnect',
    repeat('a', 64),
    999,
    '{"type":"breaks","breaks":[]}'::jsonb
  );
  IF v_result->>'outcome' <> 'accepted' OR v_result->>'replayed' <> 'true'
     OR v_result#>>'{schedule,revision}' <> '4' THEN
    RAISE EXCEPTION 'The upgraded API did not replay the previous receipt safely: %', v_result;
  END IF;
END $$;
RESET ROLE;

DO $$
DECLARE
  v_facility uuid;
  v_schedule v3.production_schedules%ROWTYPE;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3_upgrade_context;
  SELECT * INTO STRICT v_schedule FROM v3.production_schedules
    WHERE facility_id = v_facility AND production_date = DATE '2035-01-05';
  IF v_schedule.revision <> 4
     OR v_schedule.updated_at <> TIMESTAMPTZ '2026-01-02T03:04:05Z'
     OR (SELECT count(*) FROM v3.production_schedule_receipts
         WHERE facility_id = v_facility AND request_id = 'schema-0032-reconnect') <> 1 THEN
    RAISE EXCEPTION 'Reconnect replay mutated the upgraded schedule or receipt.';
  END IF;
END $$;

ROLLBACK;
