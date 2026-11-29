BEGIN;

DO $$
DECLARE
  v_facility uuid;
  v_actor uuid := '88000000-0000-4000-8000-0000000000c1';
  v_date date := DATE '2034-08-14';
  v_run_a uuid := '88000000-0000-4000-8000-0000000000c2';
  v_run_b uuid := '88000000-0000-4000-8000-0000000000c3';
  v_run_c uuid := '88000000-0000-4000-8000-0000000000c4';
  v_run_d uuid := '88000000-0000-4000-8000-0000000000c5';
  v_run uuid;
  v_template_import uuid;
  v_result jsonb;
  v_schedule jsonb;
  v_templates jsonb;
  v_live_count integer;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;

  INSERT INTO v3.products(facility_id, code, name, base_unit, active)
  VALUES (v_facility, 'QA32-PRODUCT', 'QA 32 Product', 'case', true);
  INSERT INTO v3.products(facility_id, code, name, base_unit, active)
  VALUES (v_facility, 'QA32-CARTON', 'QA 32 Carton', 'each', true);
  INSERT INTO v3.products(facility_id, code, name, base_unit, active)
  VALUES (v_facility, 'QA32-FLOUR', 'QA 32 Flour', 'lb', true);
  INSERT INTO v3.master_records(facility_id, kind, code, name, product_code, data)
  VALUES (
    v_facility, 'recipes', 'QA32-RECIPE', 'QA 32 Recipe', 'QA32-PRODUCT',
    '{"station_key":"dough","ingredients":[{"product_code":"QA32-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb
  );
  INSERT INTO v3.master_records(facility_id, kind, code, name, product_code, data)
  VALUES (
    v_facility, 'production-setups', 'QA32-SETUP', 'QA 32 Setup', 'QA32-PRODUCT',
    '{"recipe_codes":["QA32-RECIPE"],"packaging_per_case":[{"product_code":"QA32-CARTON","quantity":1,"unit":"each"}]}'::jsonb
  );
  v_result := v3.stage_setup_catalog_import(
    v_facility, v_actor, 'qa32-template', repeat('c',64), 'run-templates',
    '[{"code":"QA32-TEMPLATE","name":"QA 32 Template","data":{"brand":"QA","flavor":"32","values":{"pizzasPerCase":12,"allergen":"egg","dieType":"16in"}}}]'::jsonb
  );
  v_template_import := (v_result->>'importId')::uuid;
  PERFORM v3.apply_setup_catalog_import(v_facility, v_actor, v_template_import);

  -- The schedule catalog exposes allergen and dieType so the QA panel can
  -- resolve planned runs without a second catalog fetch.
  v_templates := v3.list_schedule_run_templates(v_facility);
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_templates) AS item(value)
    WHERE value->>'code' = 'QA32-TEMPLATE'
      AND value#>>'{values,allergen}' = 'egg'
      AND value#>>'{values,dieType}' = '16in'
      AND value#>>'{values,pizzasPerCase}' = '12'
  ) THEN
    RAISE EXCEPTION 'The schedule catalog did not expose allergen and dieType.';
  END IF;

  SELECT count(*) INTO v_live_count FROM v3.runs WHERE facility_id = v_facility;

  v_schedule := v3.get_production_schedule(v_facility, v_date);
  FOREACH v_run IN ARRAY ARRAY[v_run_a, v_run_b, v_run_c, v_run_d]::uuid[] LOOP
    v_result := v3.apply_production_schedule_command(
      v_facility, v_actor, v_date, 'qa32-add-' || v_run::text, repeat('d',64),
      (v_schedule->>'revision')::bigint,
      jsonb_build_object('type','add','run',jsonb_build_object(
        'id',v_run,'productCode','QA32-PRODUCT','productionSetupCode','QA32-SETUP',
        'runTemplateCode','QA32-TEMPLATE','targetCases',20,'notes',''
      ))
    );
    IF v_result->>'outcome' <> 'accepted' THEN
      RAISE EXCEPTION 'QA 32 fixture run was not added: %', v_result;
    END IF;
    v_schedule := v_result->'schedule';
  END LOOP;
  IF (SELECT count(*) FROM v3.runs WHERE facility_id = v_facility) <> v_live_count THEN
    RAISE EXCEPTION 'Planning QA 32 runs created live runs.';
  END IF;

  -- Full reorder: listed ids lead in the given order; breaks are untouched.
  v_result := v3.apply_production_schedule_command(
    v_facility, v_actor, v_date, 'qa32-reorder-full', repeat('e',64),
    (v_schedule->>'revision')::bigint,
    jsonb_build_object('type','reorder','order',
      to_jsonb(ARRAY[v_run_d::text, v_run_c::text, v_run_b::text, v_run_a::text]))
  );
  IF v_result->>'outcome' <> 'accepted'
     OR (SELECT string_agg(value->>'id', ',' ORDER BY ordinality) FROM jsonb_array_elements(v_result#>'{schedule,runs}') WITH ORDINALITY AS item(value, ordinality))
        <> v_run_d::text || ',' || v_run_c::text || ',' || v_run_b::text || ',' || v_run_a::text THEN
    RAISE EXCEPTION 'The full reorder did not apply the suggested order.';
  END IF;
  IF (SELECT count(*) FROM v3.runs WHERE facility_id = v_facility) <> v_live_count THEN
    RAISE EXCEPTION 'A display reorder created live runs.';
  END IF;
  v_schedule := v_result->'schedule';

  -- Partial reorder: unlisted runs keep their relative position after the
  -- ordered ones.
  v_result := v3.apply_production_schedule_command(
    v_facility, v_actor, v_date, 'qa32-reorder-partial', repeat('f',64),
    (v_schedule->>'revision')::bigint,
    jsonb_build_object('type','reorder','order', to_jsonb(ARRAY[v_run_b::text, v_run_d::text]))
  );
  IF (SELECT string_agg(value->>'id', ',' ORDER BY ordinality) FROM jsonb_array_elements(v_result#>'{schedule,runs}') WITH ORDINALITY AS item(value, ordinality))
     <> v_run_b::text || ',' || v_run_d::text || ',' || v_run_c::text || ',' || v_run_a::text THEN
    RAISE EXCEPTION 'The partial reorder did not keep unlisted runs in relative order.';
  END IF;
  v_schedule := v_result->'schedule';

  -- Idempotent retry of the same reorder: replayed, revision unchanged.
  v_result := v3.apply_production_schedule_command(
    v_facility, v_actor, v_date, 'qa32-reorder-partial', repeat('f',64),
    (v_schedule->>'revision')::bigint,
    jsonb_build_object('type','reorder','order', to_jsonb(ARRAY[v_run_b::text, v_run_d::text]))
  );
  IF v_result->>'replayed' <> 'true' THEN
    RAISE EXCEPTION 'An exact reorder retry was not recognized as a replay.';
  END IF;

  -- Validation: unknown ids, duplicates, non-string entries, and oversized
  -- lists fail closed (ERRCODE 22023 → invalid_parameter_value).
  BEGIN
    PERFORM v3.apply_production_schedule_command(
      v_facility, v_actor, v_date, 'qa32-reorder-unknown', repeat('1',64),
      (v_schedule->>'revision')::bigint,
      jsonb_build_object('type','reorder','order', to_jsonb(ARRAY['88000000-0000-4000-8000-0000000000c9'::text]))
    );
    RAISE EXCEPTION 'QA32-NOT-REJECTED';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;
END $$;

DO $$
DECLARE
  v_facility uuid;
  v_actor uuid := '88000000-0000-4000-8000-0000000000c1';
  v_date date := DATE '2034-08-14';
  v_result jsonb;
  v_schedule jsonb;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;
  v_schedule := v3.get_production_schedule(v_facility, v_date);

  -- Duplicate listed ids fail closed.
  BEGIN
    PERFORM v3.apply_production_schedule_command(
      v_facility, v_actor, v_date, 'qa32-reorder-dup', repeat('2',64),
      (v_schedule->>'revision')::bigint,
      jsonb_build_object('type','reorder','order',
        to_jsonb(ARRAY['88000000-0000-4000-8000-0000000000c3'::text, '88000000-0000-4000-8000-0000000000c3'::text]))
    );
    RAISE EXCEPTION 'QA32-DUP-NOT-REJECTED';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  -- Non-string entries fail closed.
  BEGIN
    PERFORM v3.apply_production_schedule_command(
      v_facility, v_actor, v_date, 'qa32-reorder-type', repeat('3',64),
      (v_schedule->>'revision')::bigint,
      jsonb_build_object('type','reorder','order','[42]')
    );
    RAISE EXCEPTION 'QA32-TYPE-NOT-REJECTED';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  -- Oversized lists fail closed.
  BEGIN
    PERFORM v3.apply_production_schedule_command(
      v_facility, v_actor, v_date, 'qa32-reorder-size', repeat('4',64),
      (v_schedule->>'revision')::bigint,
      jsonb_build_object('type','reorder','order',
        (SELECT jsonb_agg('88000000-0000-4000-8000-0000000000' || to_hex(g))
           FROM generate_series(1, 100) AS g))
    );
    RAISE EXCEPTION 'QA32-SIZE-NOT-REJECTED';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  -- The rejected commands left the schedule untouched.
  v_result := v3.get_production_schedule(v_facility, v_date);
  IF v_result->>'revision' <> v_schedule->>'revision' THEN
    RAISE EXCEPTION 'A rejected reorder changed the schedule revision.';
  END IF;
END $$;

ROLLBACK;
