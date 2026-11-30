\set QUIET on
\pset footer off

BEGIN;

DO $$
DECLARE
  v_facility uuid;
  v_manager uuid := '34000000-0000-4000-8000-000000000001';
  v_recorder uuid := '34000000-0000-4000-8000-000000000002';
  v_operator uuid := '34000000-0000-4000-8000-000000000003';
  v_run_a uuid := '34000000-0000-4000-8000-000000000010';
  v_run_b uuid := '34000000-0000-4000-8000-000000000011';
  v_import uuid := '34000000-0000-4000-8000-000000000020';
  v_list uuid := '34000000-0000-4000-8000-000000000030';
  v_applied uuid := '34000000-0000-4000-8000-000000000031';
  v_committed uuid := '34000000-0000-4000-8000-000000000032';
  v_date date := DATE '2034-09-24';
  v_result jsonb;
  v_first jsonb;
  v_before_schedule jsonb;
  v_before_import jsonb;
  v_before_count integer;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;
  INSERT INTO v3.staff_accounts(id, username, password_hash, disabled) VALUES
    (v_manager, 'QC34Manager', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_recorder, 'QC34Recorder', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_operator, 'QC34Operator', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false);
  INSERT INTO v3.roles(name, capabilities) VALUES ('qc-recorder-34', '["record-qc"]'::jsonb);
  INSERT INTO v3.user_roles(user_id, role_name) VALUES
    (v_manager, 'manager'), (v_recorder, 'qc-recorder-34'), (v_operator, 'operator');

  INSERT INTO v3.products(facility_id, code, name, base_unit, active) VALUES
    (v_facility, 'QC34-PRODUCT', 'QC 34 Product', 'case', true),
    (v_facility, 'QC34-CARTON', 'QC 34 Carton', 'each', true),
    (v_facility, 'QC34-FLOUR', 'QC 34 Flour', 'lb', true);
  INSERT INTO v3.master_records(facility_id, kind, code, name, product_code, data) VALUES
    (v_facility, 'recipes', 'QC34-DOUGH', 'QC 34 Dough', 'QC34-PRODUCT',
      '{"station_key":"dough","ingredients":[{"product_code":"QC34-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb),
    (v_facility, 'production-setups', 'QC34-SETUP', 'QC 34 Setup', 'QC34-PRODUCT',
      '{"recipe_codes":["QC34-DOUGH"],"packaging_per_case":[{"product_code":"QC34-CARTON","quantity":1,"unit":"each"}]}'::jsonb);
  INSERT INTO v3.production_schedules(facility_id, production_date, revision, plan, updated_by)
  VALUES (v_facility, v_date, 7, jsonb_build_object(
    'productionStartTime', '06:00', 'breaks', '[]'::jsonb,
    'runs', jsonb_build_array(
      jsonb_build_object('id', v_run_a, 'productCode', 'QC34-PRODUCT',
        'productionSetupCode', 'QC34-SETUP', 'runTemplateCode', 'QC34-TEMPLATE',
        'targetCases', 20, 'notes', 'schedule owner note'),
      jsonb_build_object('id', v_run_b, 'productCode', 'QC34-PRODUCT',
        'productionSetupCode', 'QC34-SETUP', 'runTemplateCode', 'QC34-TEMPLATE',
        'targetCases', 10, 'notes', '')
    )), v_manager);
  INSERT INTO v3.schedule_imports(facility_id, import_id, actor_id, request_id, request_hash, source, runs, created_at)
  VALUES (v_facility, v_import, v_manager, 'qc34-import', repeat('a', 64),
    '{"fileName":"synthetic-schedule.xlsx","fileSha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","parserVersion":"test"}'::jsonb,
    jsonb_build_array(
      jsonb_build_object('id', v_run_a, 'date', v_date, 'brand', 'QC',
        'flavor', '34', 'targetCases', 20, 'source', '{"sheet":"Day","row":4,"cells":{"brand":"A4"}}'::jsonb),
      jsonb_build_object('id', v_run_b, 'date', v_date + 1, 'brand', 'QC',
        'flavor', '35', 'targetCases', 10, 'source', '{"sheet":"Day","row":5,"cells":{"brand":"A5"}}'::jsonb)
    ), clock_timestamp());
  INSERT INTO v3.schedule_import_dates(facility_id, import_id, production_date, status)
  VALUES (v_facility, v_import, v_date, 'staged');
  SELECT to_jsonb(s) INTO v_before_schedule FROM v3.production_schedules s
    WHERE s.facility_id = v_facility AND s.production_date = v_date;
  SELECT to_jsonb(i) INTO v_before_import FROM v3.schedule_imports i
    WHERE i.facility_id = v_facility AND i.import_id = v_import;
  SELECT count(*) INTO v_before_count FROM v3.runs WHERE facility_id = v_facility;

  v_result := v3.get_qc_planning(v_recorder, v_date);
  ASSERT v_result#>>'{schedule,revision}' = '7', 'Schedule revision was not exposed read-only';
  ASSERT jsonb_array_length(v_result#>'{schedule,runs}') = 2, 'Applied schedule runs missing';
  ASSERT v_result#>'{schedule,runs,0,recipes,0}' @> '{"code":"QC34-DOUGH","name":"QC 34 Dough"}'::jsonb,
    'Applied recipe identity missing';
  ASSERT v_result#>>'{committedImports,0,rowCount}' = '1', 'Import aggregate count is wrong';
  ASSERT v_result#>'{committedImports,0}' ?& ARRAY['importId','fileName','rowCount','status','createdAt']
    AND NOT (v_result#>'{committedImports,0}') ? 'runs', 'QC exposed individual import rows';
  ASSERT jsonb_array_length(v_result->'lists') = 0, 'New planning date was not empty';

  BEGIN
    PERFORM v3.save_qc_planning_list(v_recorder, 'qc34-denied-save', repeat('c', 64), v_list, 0,
      jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', '', 'items', '[]'::jsonb));
    RAISE EXCEPTION 'Recorder without manage-qc saved a planning list';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM v3.get_qc_planning(v_operator, v_date);
    RAISE EXCEPTION 'Operator without record-qc read planning sources';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  v_first := v3.save_qc_planning_list(v_manager, 'qc34-save', repeat('d', 64), v_list, 0,
    jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', 'Upcoming labels',
      'items', jsonb_build_array(
        jsonb_build_object('itemId', v_applied, 'sourceKind', 'applied-recipe',
          'scheduleRunId', v_run_a, 'recipeCode', 'QC34-DOUGH', 'importId', NULL, 'notes', 'Review film'),
        jsonb_build_object('itemId', v_committed, 'sourceKind', 'committed-import',
          'scheduleRunId', NULL, 'recipeCode', NULL, 'importId', v_import, 'notes', 'Aggregate only')
      )));
  ASSERT v_first->>'outcome' = 'accepted' AND v_first#>>'{list,revision}' = '1',
    'Planning list was not accepted at revision 1';
  ASSERT jsonb_array_length(v_first#>'{list,items}') = 2
    AND v_first#>>'{list,items,0,sourceLabel}' LIKE '%QC34-DOUGH%'
    AND v_first#>>'{list,items,1,sourceCount}' = '1', 'Source snapshots were not derived by the server';
  ASSERT v_first#>>'{list,items,0,currentReview}' IS NULL
    AND jsonb_array_length(v_first#>'{list,items,0,reviews}') = 0, 'New item was not pending';
  v_result := v3.save_qc_planning_list(v_manager, 'qc34-save', repeat('d', 64), v_list, 0,
    jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', 'Upcoming labels',
      'items', jsonb_build_array(
        jsonb_build_object('itemId', v_applied, 'sourceKind', 'applied-recipe',
          'scheduleRunId', v_run_a, 'recipeCode', 'QC34-DOUGH', 'importId', NULL, 'notes', 'Review film'),
        jsonb_build_object('itemId', v_committed, 'sourceKind', 'committed-import',
          'scheduleRunId', NULL, 'recipeCode', NULL, 'importId', v_import, 'notes', 'Aggregate only')
      )));
  ASSERT v_result = v_first || '{"replayed":true}'::jsonb, 'Exact list retry was not original receipt replay';
  BEGIN
    PERFORM v3.save_qc_planning_list(v_manager, 'qc34-save', repeat('e', 64), v_list, 0,
      jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', 'Changed', 'items', '[]'::jsonb));
    RAISE EXCEPTION 'Request-ID reuse with different list bytes was accepted';
  EXCEPTION WHEN SQLSTATE 'P2002' THEN NULL;
  END;
  v_result := v3.save_qc_planning_list(v_manager, 'qc34-stale', repeat('f', 64), v_list, 0,
    jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', 'Stale', 'items', '[]'::jsonb));
  ASSERT v_result->>'outcome' = 'conflict' AND v_result#>>'{list,revision}' = '1',
    'Stale list save did not return canonical state';

  v_first := v3.review_qc_planning_item(v_manager, 'qc34-review', repeat('0', 64),
    v_list, v_applied, 1, '{"state":"reviewed","notes":"Compared with approved reference"}'::jsonb);
  ASSERT v_first#>>'{list,revision}' = '2'
    AND v_first#>>'{list,items,0,currentReview,state}' = 'reviewed', 'Review was not accepted';
  v_result := v3.review_qc_planning_item(v_manager, 'qc34-review', repeat('0', 64),
    v_list, v_applied, 1, '{"state":"reviewed","notes":"Compared with approved reference"}'::jsonb);
  ASSERT v_result = v_first || '{"replayed":true}'::jsonb, 'Exact review retry was not replayed';
  v_result := v3.review_qc_planning_item(v_manager, 'qc34-attention', repeat('1', 64),
    v_list, v_applied, 2, '{"state":"needs-attention","notes":"Recheck shipper"}'::jsonb);
  ASSERT v_result#>>'{list,revision}' = '3'
    AND jsonb_array_length(v_result#>'{list,items,0,reviews}') = 2, 'Review history was not appended';

  v_result := v3.list_qc_planning_review(v_recorder, v_date, 'label', 'reviewed', NULL);
  ASSERT jsonb_array_length(v_result->'items') = 0, 'Historical reviewed state leaked into current filter';
  v_result := v3.list_qc_planning_review(v_recorder, v_date, NULL, 'needs-attention', 'shipper');
  ASSERT jsonb_array_length(v_result->'items') = 1
    AND jsonb_array_length(v_result#>'{items,0,reviews}') = 2,
    'Current filter hid append-only review history';

  -- Removing an item preserves its identity and history; positions belong to
  -- the QC list and never reorder the production schedule.
  v_result := v3.save_qc_planning_list(v_manager, 'qc34-remove', repeat('2', 64), v_list, 3,
    jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', 'Import review only',
      'items', jsonb_build_array(jsonb_build_object('itemId', v_committed,
        'sourceKind', 'committed-import', 'scheduleRunId', NULL, 'recipeCode', NULL,
        'importId', v_import, 'notes', 'Aggregate review'))));
  ASSERT v_result#>>'{list,revision}' = '4', 'List edit did not advance revision';
  ASSERT (SELECT active FROM v3.qc_planning_items
    WHERE facility_id = v_facility AND list_id = v_list AND item_id = v_applied) = false,
    'Removed item was deleted instead of retired';
  ASSERT (SELECT count(*) FROM v3.qc_planning_review_history
    WHERE facility_id = v_facility AND list_id = v_list AND item_id = v_applied) = 2,
    'Removing an item erased review history';
  v_result := v3.list_qc_planning_review(v_recorder, v_date, NULL, 'needs-attention', NULL);
  ASSERT jsonb_array_length(v_result->'items') = 1
    AND v_result#>>'{items,0,active}' = 'false', 'Retired item history was not queryable';

  BEGIN
    PERFORM v3.save_qc_planning_list(v_manager, 'qc34-identity', repeat('3', 64), v_list, 4,
      jsonb_build_object('productionDate', v_date, 'kind', 'label', 'notes', '',
        'items', jsonb_build_array(jsonb_build_object('itemId', v_committed,
          'sourceKind', 'applied-recipe', 'scheduleRunId', v_run_a, 'recipeCode', 'QC34-DOUGH',
          'importId', NULL, 'notes', ''))));
    RAISE EXCEPTION 'Stable item identity was moved to another source';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  BEGIN
    UPDATE v3.qc_planning_review_history SET notes = 'rewrite'
      WHERE facility_id = v_facility AND list_id = v_list AND item_id = v_applied;
    RAISE EXCEPTION 'Review history was mutable';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  ASSERT (SELECT to_jsonb(s) FROM v3.production_schedules s
    WHERE s.facility_id = v_facility AND s.production_date = v_date) = v_before_schedule,
    'QC planning mutated the production schedule';
  ASSERT (SELECT to_jsonb(i) FROM v3.schedule_imports i
    WHERE i.facility_id = v_facility AND i.import_id = v_import) = v_before_import,
    'QC planning mutated the committed import';
  ASSERT (SELECT count(*) FROM v3.runs WHERE facility_id = v_facility) = v_before_count,
    'QC planning created live runs';
  ASSERT (SELECT count(*) FROM v3.qc_command_receipts WHERE actor_id = v_manager
    AND request_id IN ('qc34-save', 'qc34-review')) = 2, 'Exact command receipts missing';
  ASSERT (SELECT count(*) FROM v3.qc_audit_events WHERE actor_id = v_manager
    AND action IN ('planning-list-saved', 'planning-item-reviewed')) = 4, 'Planning audit evidence missing';
END
$$;

-- The restricted role can execute the API functions but cannot read QC or
-- source tables directly, and cannot call a manager command as a recorder.
SET ROLE v3_api_test;
SELECT v3.get_qc_planning('34000000-0000-4000-8000-000000000002', DATE '2034-09-24') IS NOT NULL;
DO $$
BEGIN
  BEGIN
    PERFORM count(*) FROM v3.qc_planning_lists;
    RAISE EXCEPTION 'Restricted role read planning tables directly';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM v3.review_qc_planning_item(
      '34000000-0000-4000-8000-000000000002', 'qc34-role-denied', repeat('4', 64),
      '34000000-0000-4000-8000-000000000030', '34000000-0000-4000-8000-000000000032', 4,
      '{"state":"reviewed","notes":""}'::jsonb);
    RAISE EXCEPTION 'Restricted recorder reviewed an item';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
END
$$;
RESET ROLE;

ROLLBACK;
