BEGIN;

DO $$
DECLARE
  v_facility uuid;
  v_actor uuid := '89000000-0000-4000-8000-000000000001';
  v_actor_b uuid := '89000000-0000-4000-8000-00000000000b';
  v_date_a date := DATE '2033-06-10';
  v_template uuid := '89000000-0000-4000-8000-0000000000a1';
  v_run_a1 uuid := '89000000-0000-4000-8000-0000000000a2';
  v_run_a2 uuid := '89000000-0000-4000-8000-0000000000a3';
  v_run_b1 uuid := '89000000-0000-4000-8000-0000000000a4';
  v_import uuid := '89000000-0000-4000-8000-0000000000a5';
  v_import_b uuid := '89000000-0000-4000-8000-0000000000a6';
  v_import_c uuid := '89000000-0000-4000-8000-0000000000a7';
  v_setup_import uuid := '89000000-0000-4000-8000-0000000000a8';
  v_setup_import_b uuid := '89000000-0000-4000-8000-0000000000a9';
  v_setup_import_c uuid := '89000000-0000-4000-8000-0000000000aa';
  v_setup_import_d uuid := '89000000-0000-4000-8000-0000000000ab';
  v_result jsonb;
  v_runs jsonb;
  v_merged_run jsonb;
  v_summary jsonb;
  v_live_count integer;
  v_import_base integer;
  v_setup_import_base integer;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;
  INSERT INTO v3.products(facility_id,code,name,base_unit,active)
    VALUES (v_facility,'IMP31-PRODUCT-A','Import 31 Product A','case',true);
  INSERT INTO v3.products(facility_id,code,name,base_unit,active)
    VALUES (v_facility,'IMP31-PRODUCT-B','Import 31 Product B','case',true);
  INSERT INTO v3.products(facility_id,code,name,base_unit,active)
    VALUES (v_facility,'IMP31-FLOUR','Import 31 Flour','lb',true);
  INSERT INTO v3.master_records(facility_id,kind,code,name,product_code,data) VALUES (
    v_facility,'recipes','IMP31-RECIPE','Import 31 Recipe','IMP31-PRODUCT-A',
    '{"station_key":"dough","ingredients":[{"product_code":"IMP31-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb
  );
  INSERT INTO v3.master_records(facility_id,kind,code,name,product_code,data) VALUES (
    v_facility,'production-setups','IMP31-SETUP','Import 31 Setup','IMP31-PRODUCT-A',
    '{"recipe_codes":["IMP31-RECIPE"],"packaging_per_case":[{"product_code":"IMP31-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb
  );
  INSERT INTO v3.master_records(facility_id,kind,code,name,product_code,data) VALUES (
    v_facility,'recipes','IMP31-RECIPE-B','Import 31 Recipe B','IMP31-PRODUCT-B',
    '{"station_key":"dough","ingredients":[{"product_code":"IMP31-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb
  );
  INSERT INTO v3.master_records(facility_id,kind,code,name,product_code,data) VALUES (
    v_facility,'production-setups','IMP31-SETUP-B','Import 31 Setup B','IMP31-PRODUCT-B',
    '{"recipe_codes":["IMP31-RECIPE-B"],"packaging_per_case":[{"product_code":"IMP31-FLOUR","quantity":1,"unit":"lb"}]}'::jsonb
  );
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-template',repeat('a',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE","name":"Import 31 Template","data":{"brand":"Import","flavor":"31","values":{"pizzasPerCase":12}}}]'::jsonb
  );
  v_template := (v_result->>'importId')::uuid;
  PERFORM v3.apply_setup_catalog_import(v_facility,v_actor,v_template);
  v_live_count := (SELECT count(*) FROM v3.runs WHERE facility_id = v_facility);
  v_import_base := (SELECT count(*) FROM v3.schedule_imports WHERE facility_id = v_facility);
  v_setup_import_base := (SELECT count(*) FROM v3.setup_catalog_imports WHERE facility_id = v_facility);

  -- Rows carrying the same run ID for the same date (duplicate order lines,
  -- per the preview's shared content IDs) merge into one staged run with
  -- summed cases and full provenance; a different-run row is untouched.
  v_runs := jsonb_build_array(
    jsonb_build_object(
      'date',v_date_a,'id',v_run_a1,'productCode','IMP31-PRODUCT-A','productionSetupCode','IMP31-SETUP',
      'runTemplateCode','IMP31-TEMPLATE','targetCases',20,'notes','First half',
      'source',jsonb_build_object('workbook','recurring-schedule.xlsx','sheet','Day A','row',2,
        'cells',jsonb_build_object('brand','A2','flavor','B2','targetCases','C2'))
    ),
    jsonb_build_object(
      'date',v_date_a,'id',v_run_a1,'productCode','IMP31-PRODUCT-A','productionSetupCode','IMP31-SETUP',
      'runTemplateCode','IMP31-TEMPLATE','targetCases',30,'notes','Second half',
      'source',jsonb_build_object('workbook','recurring-schedule.xlsx','sheet','Day A','row',3,
        'cells',jsonb_build_object('brand','A3','flavor','B3','targetCases','C3'))
    ),
    jsonb_build_object(
      'date',v_date_a,'id',v_run_b1,'productCode','IMP31-PRODUCT-B','productionSetupCode','IMP31-SETUP-B',
      'runTemplateCode','IMP31-TEMPLATE','targetCases',7,'notes','',
      'source',jsonb_build_object('workbook','recurring-schedule.xlsx','sheet','Day A','row',4,
        'cells',jsonb_build_object('brand','A4','flavor','B4','targetCases','C4'))
    )
  );
  v_result := v3.stage_schedule_import(
    v_facility,v_actor,v_import,'imp31-stage',repeat('1',64),
    jsonb_build_object('fileName','recurring-schedule.xlsx','sha256',repeat('1',64),'parserVersion','v1-schedule-import/1'),v_runs
  );
  IF v_result->>'outcome' <> 'staged' OR v_result->>'replayed' <> 'false'
     OR jsonb_array_length(v_result#>'{import,runs}') <> 2 THEN
    RAISE EXCEPTION 'Duplicate schedule rows did not merge into one canonical run: %', v_result;
  END IF;
  v_merged_run := (SELECT value FROM jsonb_array_elements(v_result#>'{import,runs}') item(value)
    WHERE value->>'id' = v_run_a1::text);
  IF v_merged_run IS NULL
     OR v_merged_run->>'targetCases' <> '50'
     OR v_merged_run->>'notes' NOT IN ('First half · Second half','Second half · First half')
     OR v_merged_run->'mergedFrom' IS NULL
     OR jsonb_array_length(v_merged_run->'mergedFrom') <> 2
     OR v_merged_run#>'{mergedFrom,0,row}' IS DISTINCT FROM jsonb '2'::jsonb
     OR v_merged_run#>'{mergedFrom,1,row}' IS DISTINCT FROM jsonb '3'::jsonb THEN
    RAISE EXCEPTION 'Merged schedule run did not sum cases and keep provenance: %', v_merged_run;
  END IF;
  IF (SELECT value FROM jsonb_array_elements(v_result#>'{import,runs}') item(value)
      WHERE value->>'id' = v_run_b1::text)->'mergedFrom' IS NOT NULL THEN
    RAISE EXCEPTION 'A non-duplicate schedule row gained mergedFrom provenance.';
  END IF;
  IF EXISTS (SELECT 1 FROM v3.production_schedules WHERE facility_id = v_facility AND production_date = v_date_a) THEN
    RAISE EXCEPTION 'Staging a recurring schedule import mutated a production schedule.';
  END IF;

  -- Unchanged re-upload of the current lineage hash returns the prior import.
  v_result := v3.stage_schedule_import(
    v_facility,v_actor_b,v_import_b,'imp31-stage-again',repeat('2',64),
    jsonb_build_object('fileName','recurring-schedule-renamed.xlsx','sha256',repeat('1',64),'parserVersion','v1-schedule-import/1'),v_runs
  );
  IF v_result->>'outcome' <> 'unchanged' OR v_result->>'replayed' <> 'false'
     OR v_result#>>'{import,importId}' <> v_import::text
     OR (SELECT count(*) FROM v3.schedule_imports WHERE facility_id = v_facility) <> v_import_base + 1 THEN
    RAISE EXCEPTION 'Unchanged schedule re-upload was staged instead of skipped: %', v_result;
  END IF;

  -- A lineage whose dates were all undone stages again; a superseding newer
  -- hash keeps older content re-uploadable (rollback).
  v_result := v3.apply_schedule_import(v_facility,v_actor,v_import,v_date_a,'imp31-apply',repeat('3',64),0);
  IF v_result->>'outcome' <> 'accepted' OR v_result->>'createdRunCount' <> '2'
     OR jsonb_array_length(v_result#>'{schedule,runs}') <> 2
     OR v_result#>>'{schedule,runs,0,targetCases}' <> '50' THEN
    RAISE EXCEPTION 'Merged schedule run did not apply as one run with summed cases: %', v_result;
  END IF;
  PERFORM v3.undo_schedule_import(v_facility,v_actor,v_import,v_date_a,'imp31-undo',repeat('4',64),1);
  v_result := v3.stage_schedule_import(
    v_facility,v_actor,v_import_c,'imp31-restored',repeat('5',64),
    jsonb_build_object('fileName','recurring-schedule.xlsx','sha256',repeat('1',64),'parserVersion','v1-schedule-import/1'),v_runs
  );
  IF v_result->>'outcome' <> 'staged' OR v_result->>'replayed' <> 'false'
     OR (SELECT count(*) FROM v3.schedule_imports WHERE facility_id = v_facility) <> v_import_base + 2 THEN
    RAISE EXCEPTION 'A fully undone lineage did not stage its re-upload again.';
  END IF;

  -- Merged sums stay bounded: an overflowing group fails closed like any
  -- other invalid canonical row.
  BEGIN
    PERFORM v3.stage_schedule_import(
      v_facility,v_actor,'89000000-0000-4000-8000-0000000000ac','imp31-overflow',repeat('6',64),
      jsonb_build_object('fileName','overflow.xlsx','sha256',repeat('7',64),'parserVersion','v1-schedule-import/1'),
      jsonb_build_array(
        jsonb_build_object('date',v_date_a,'id',v_run_a1,'productCode','IMP31-PRODUCT-A','productionSetupCode','IMP31-SETUP',
          'runTemplateCode','IMP31-TEMPLATE','targetCases',9999999,'notes','',
          'source',jsonb_build_object('workbook','overflow.xlsx','sheet','Day A','row',2,
            'cells',jsonb_build_object('brand','A2','flavor','B2','targetCases','C2'))),
        jsonb_build_object('date',v_date_a,'id',v_run_a1,'productCode','IMP31-PRODUCT-A','productionSetupCode','IMP31-SETUP',
          'runTemplateCode','IMP31-TEMPLATE','targetCases',9999999,'notes','',
          'source',jsonb_build_object('workbook','overflow.xlsx','sheet','Day A','row',3,
            'cells',jsonb_build_object('brand','A3','flavor','B3','targetCases','C3')))
      )
    );
    RAISE EXCEPTION 'IMP31 overflow staged instead of failing closed.';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM NOT LIKE '%invalid%' THEN RAISE; END IF;
  END;
  -- Rows claiming the same run must agree on its product/setup/template.
  BEGIN
    PERFORM v3.stage_schedule_import(
      v_facility,v_actor,'89000000-0000-4000-8000-0000000000ae','imp31-conflict',repeat('8',64),
      jsonb_build_object('fileName','conflict.xlsx','sha256',repeat('9',64),'parserVersion','v1-schedule-import/1'),
      jsonb_build_array(
        jsonb_build_object('date',v_date_a,'id',v_run_b1,'productCode','IMP31-PRODUCT-B','productionSetupCode','IMP31-SETUP-B',
          'runTemplateCode','IMP31-TEMPLATE','targetCases',5,'notes','',
          'source',jsonb_build_object('workbook','conflict.xlsx','sheet','Day A','row',2,
            'cells',jsonb_build_object('brand','A2','flavor','B2','targetCases','C2'))),
        jsonb_build_object('date',v_date_a,'id',v_run_b1,'productCode','IMP31-PRODUCT-A','productionSetupCode','IMP31-SETUP',
          'runTemplateCode','IMP31-TEMPLATE','targetCases',5,'notes','',
          'source',jsonb_build_object('workbook','conflict.xlsx','sheet','Day A','row',3,
            'cells',jsonb_build_object('brand','A3','flavor','B3','targetCases','C3')))
      )
    );
    RAISE EXCEPTION 'IMP31 conflicting duplicate rows staged instead of failing closed.';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM NOT LIKE '%disagree%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM v3.stage_schedule_import(
      v_facility,v_actor,'89000000-0000-4000-8000-0000000000ad','imp31-bad-prov',repeat('6',64),
      jsonb_build_object('fileName','bad-prov.xlsx','sha256',repeat('8',64),'parserVersion','v1-schedule-import/1'),
      jsonb_build_array(
        jsonb_build_object('date',v_date_a,'id',v_run_b1,'productCode','IMP31-PRODUCT-B','productionSetupCode','IMP31-SETUP-B',
          'runTemplateCode','IMP31-TEMPLATE','targetCases',5,'notes','','mergedFrom','not-an-array',
          'source',jsonb_build_object('workbook','bad-prov.xlsx','sheet','Day A','row',2,
            'cells',jsonb_build_object('brand','A2','flavor','B2','targetCases','C2')))
      )
    );
    RAISE EXCEPTION 'IMP31 malformed provenance staged instead of failing closed.';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM NOT LIKE '%invalid shape%' THEN RAISE; END IF;
  END;

  -- Setup catalog staging skips an unchanged re-upload per family lineage.
  -- Source-summary linkage pins non-premix source families to run-templates.
  v_summary := jsonb_build_object(
    'sourceFamily','spec-sheets','sourceSha256',repeat('9',64),'parserVersion','v1-source-import/2',
    'sourceRows',1,'importedRows',1,'skippedRows',0,'unresolvedRows',0
  );
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-tpl-sum',repeat('e',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE-S","name":"Import 31 Template S","data":{"brand":"Import","flavor":"33","values":{"pizzasPerCase":12}},"source":{"workbook":"recurring-spec.xlsx","cell":"A2"},"sourceDetails":null}]'::jsonb,
    v_summary
  );
  v_setup_import := (v_result->>'importId')::uuid;
  IF v_result->>'outcome' <> 'staged' OR v_result->>'replayed' <> 'false'
     OR v_result#>>'{sourceSummary,sourceSha256}' <> repeat('9',64) THEN
    RAISE EXCEPTION 'Setup catalog staging did not retain the source summary: %', v_result;
  END IF;
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor_b,'imp31-tpl-sum-again',repeat('f',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE-S","name":"Import 31 Template S","data":{"brand":"Import","flavor":"33","values":{"pizzasPerCase":12}},"source":{"workbook":"recurring-spec.xlsx","cell":"A2"},"sourceDetails":null}]'::jsonb,
    v_summary
  );
  IF v_result->>'outcome' <> 'unchanged' OR v_result->>'importId' <> v_setup_import::text
     OR v_result->>'rowCount' <> '1'
     OR (SELECT count(*) FROM v3.setup_catalog_imports WHERE facility_id = v_facility) <> v_setup_import_base + 1 THEN
    RAISE EXCEPTION 'Unchanged setup catalog re-upload was staged instead of skipped: %', v_result;
  END IF;

  -- A different family with the same source hash is a different lineage and
  -- stages normally (premix-sheets linkage pins that family to mixes).
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-mix',repeat('0',64),'mixes',
    '[{"code":"IMP31-MIX","name":"Import 31 Mix","data":{"brand":"Import","flavor":"34","batchSizeLbs":50,"daysEarly":0,"notes":"","isPrep":false,"enabled":true,"components":[]},"source":{"workbook":"recurring-premix.xlsx","cell":"A2"},"sourceDetails":null}]'::jsonb,
    jsonb_build_object(
      'sourceFamily','premix-sheets','sourceSha256',repeat('9',64),'parserVersion','v1-source-import/2',
      'sourceRows',1,'importedRows',1,'skippedRows',0,'unresolvedRows',0
    )
  );
  v_setup_import_b := (v_result->>'importId')::uuid;
  IF v_result->>'outcome' <> 'staged'
     OR (SELECT count(*) FROM v3.setup_catalog_imports WHERE facility_id = v_facility) <> v_setup_import_base + 2 THEN
    RAISE EXCEPTION 'A different-family import with a known hash was skipped.';
  END IF;

  -- Applied then undone lineage stages again with the same hash.
  PERFORM v3.apply_setup_catalog_import(v_facility,v_actor,v_setup_import);
  v_result := v3.undo_setup_catalog_import(v_facility,v_actor,v_setup_import);
  IF v_result->>'outcome' <> 'undone' THEN
    RAISE EXCEPTION 'Setup catalog Undo did not accept: %', v_result;
  END IF;
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-tpl-revived',repeat('1',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE-S","name":"Import 31 Template S","data":{"brand":"Import","flavor":"33","values":{"pizzasPerCase":12}},"source":{"workbook":"recurring-spec.xlsx","cell":"A2"},"sourceDetails":null}]'::jsonb,
    v_summary
  );
  v_setup_import_c := (v_result->>'importId')::uuid;
  IF v_result->>'outcome' <> 'staged' OR v_setup_import_c = v_setup_import THEN
    RAISE EXCEPTION 'An undone setup catalog lineage did not stage its re-upload again.';
  END IF;

  -- The current not-undone lineage head still skips its own hash.
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-tpl-third',repeat('2',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE-S","name":"Import 31 Template S","data":{"brand":"Import","flavor":"33","values":{"pizzasPerCase":12}},"source":{"workbook":"recurring-spec.xlsx","cell":"A2"},"sourceDetails":null}]'::jsonb,
    v_summary
  );
  IF v_result->>'outcome' <> 'unchanged' OR v_result->>'importId' <> v_setup_import_c::text THEN
    RAISE EXCEPTION 'The revived lineage head did not skip its own hash: %', v_result;
  END IF;

  -- Staging without a source summary never skips.
  v_result := v3.stage_setup_catalog_import(
    v_facility,v_actor,'imp31-tpl-nosum',repeat('3',64),'run-templates',
    '[{"code":"IMP31-TEMPLATE-NS","name":"Import 31 Template NS","data":{"brand":"Import","flavor":"35","values":{"pizzasPerCase":12}}}]'::jsonb
  );
  v_setup_import_d := (v_result->>'importId')::uuid;
  IF v_result->>'outcome' <> 'staged'
     OR (SELECT count(*) FROM v3.setup_catalog_imports WHERE facility_id = v_facility) <> v_setup_import_base + 4 THEN
    RAISE EXCEPTION 'A summary-less setup catalog import was skipped.';
  END IF;

  IF (SELECT count(*) FROM v3.runs WHERE facility_id = v_facility) <> v_live_count THEN
    RAISE EXCEPTION 'Recurring staging Apply/Undo created or modified live runs.';
  END IF;
END
$$;

ROLLBACK;
