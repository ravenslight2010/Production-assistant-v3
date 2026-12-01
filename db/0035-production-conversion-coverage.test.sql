BEGIN;

DO $$
DECLARE
  v_facility uuid;
  v_actor uuid := '96000000-0000-4000-8000-000000000001';
  v_today date := (clock_timestamp() AT TIME ZONE 'America/Chicago')::date;
  v_onsite uuid := '96000000-0000-4000-8000-000000000011';
  v_reserve_one uuid := '96000000-0000-4000-8000-000000000012';
  v_reserve_two uuid := '96000000-0000-4000-8000-000000000013';
  v_result jsonb;
  v_guidance jsonb;
  v_row jsonb;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;

  INSERT INTO v3.inventory_warehouses(facility_id,id,name,is_production,created_by,active) VALUES
    (v_facility,v_onsite,'CV34 Onsite',true,v_actor,true),
    (v_facility,v_reserve_one,'CV34 Reserve One',false,v_actor,true),
    (v_facility,v_reserve_two,'CV34 Reserve Two',false,v_actor,true);

  -- Ingredient catalog: ING-OLD merges into ING-FLOUR; both must resolve to
  -- the canonical ING-FLOUR group at coverage time.
  v_result := v3.stage_setup_catalog_import(v_facility,v_actor,'cv34-ingredients',repeat('a',64),'ingredients',
    ('[{"code":"ING-FLOUR","name":"Flour","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":null,"enabled":true}},' ||
    '{"code":"ING-OLD","name":"Old Flour","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":"ING-FLOUR","enabled":true}},' ||
    '{"code":"ING-UNCONF","name":"Unconfirmed Flour","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":null,"enabled":true}},' ||
    '{"code":"ING-CHEESE","name":"Coverage Cheese","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":null,"enabled":true}}]')::jsonb);
  PERFORM v3.apply_setup_catalog_import(v_facility,v_actor,(v_result->>'importId')::uuid);

  -- Merge cycles cannot be staged through the catalog apply path, so stage a
  -- valid chain and flip the second pointer afterwards; the resolver must
  -- terminate via its seen-set rather than loop.
  v_result := v3.stage_setup_catalog_import(v_facility,v_actor,'cv34-cycle',repeat('d',64),'ingredients',
    ('[{"code":"ING-CYC-A","name":"Cycle A","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":"ING-CYC-B","enabled":true}},' ||
    '{"code":"ING-CYC-B","name":"Cycle B","data":{"categories":[],"allergens":[],"allergensReviewed":false,"mergedIntoCode":null,"enabled":true}}]')::jsonb);
  PERFORM v3.apply_setup_catalog_import(v_facility,v_actor,(v_result->>'importId')::uuid);
  UPDATE v3.setup_ingredient_records SET data=jsonb_set(data,'{mergedIntoCode}','"ING-CYC-A"')
  WHERE facility_id=v_facility AND code='ING-CYC-B';

  -- Linked products. Factors are production units (lb) per inventory unit (bag).
  INSERT INTO v3.products(facility_id,code,name,base_unit,active,production_ingredient_code,conversion_factor) VALUES
    (v_facility,'CV34-BAG-FLOUR','Flour bag','bag',true,'ING-FLOUR',50),
    (v_facility,'CV34-MERGE-BAG','Old flour bag','bag',true,'ING-OLD',25),
    (v_facility,'CV34-UNCONF','Unconfirmed bag','bag',true,'ING-UNCONF',NULL),
    (v_facility,'CV34-CHEESE','Cheese bag','bag',true,'ING-CHEESE',20),
    (v_facility,'CV34-PIZZA-A','Coverage Pizza A','case',true,NULL,NULL),
    (v_facility,'CV34-PIZZA-B','Coverage Pizza B','case',true,NULL,NULL),
    (v_facility,'CV34-PIZZA-C','Coverage Pizza C','case',true,NULL,NULL),
    (v_facility,'CV34-BOX','Coverage box','each',true,NULL,NULL);

  INSERT INTO v3.master_records(facility_id,kind,code,name,product_code,data) VALUES
    (v_facility,'recipes','CV34-RECIPE-FLOUR','Coverage flour recipe','CV34-PIZZA-A',
      '{"station_key":"dough","ingredients":[{"product_code":"CV34-BAG-FLOUR","quantity":1,"unit":"bag"},{"product_code":"CV34-MERGE-BAG","quantity":1,"unit":"bag"}]}'::jsonb),
    (v_facility,'recipes','CV34-RECIPE-UNCONF','Coverage unconfirmed recipe','CV34-PIZZA-B',
      '{"station_key":"dough","ingredients":[{"product_code":"CV34-UNCONF","quantity":1,"unit":"bag"}]}'::jsonb),
    (v_facility,'recipes','CV34-RECIPE-CHEESE','Coverage cheese recipe','CV34-PIZZA-C',
      '{"station_key":"dough","ingredients":[{"product_code":"CV34-CHEESE","quantity":1,"unit":"bag"}]}'::jsonb),
    (v_facility,'production-setups','CV34-SETUP-A','Coverage setup A','CV34-PIZZA-A',
      '{"recipe_codes":["CV34-RECIPE-FLOUR"],"packaging_per_case":[{"product_code":"CV34-BOX","quantity":1,"unit":"each"}]}'::jsonb),
    (v_facility,'production-setups','CV34-SETUP-B','Coverage setup B','CV34-PIZZA-B',
      '{"recipe_codes":["CV34-RECIPE-UNCONF"],"packaging_per_case":[{"product_code":"CV34-BOX","quantity":1,"unit":"each"}]}'::jsonb),
    (v_facility,'production-setups','CV34-SETUP-C','Coverage setup C','CV34-PIZZA-C',
      '{"recipe_codes":["CV34-RECIPE-CHEESE"],"packaging_per_case":[{"product_code":"CV34-BOX","quantity":1,"unit":"each"}]}'::jsonb);

  v_result := v3.stage_setup_catalog_import(v_facility,v_actor,'cv34-template',repeat('b',64),'run-templates',
    '[{"code":"CV34-TEMPLATE","name":"Coverage template","data":{"brand":"CV34","flavor":"Test","values":{"crustsPerCase":2,"doughBatchYield":4}}}]'::jsonb);
  PERFORM v3.apply_setup_catalog_import(v_facility,v_actor,(v_result->>'importId')::uuid);

  -- Onsite flour: 4 bags x 50 + 1 old bag x 25 = 225 lb covered of 375 lb needed.
  -- Cheese: 3 bags x 20 = 60 lb covered of 40 lb needed.
  INSERT INTO v3.inventory_balances(facility_id,warehouse_id,product_id,quantity,revision)
  SELECT v_facility,v_onsite,id,4,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR'
  UNION ALL SELECT v_facility,v_onsite,id,1,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-MERGE-BAG'
  UNION ALL SELECT v_facility,v_onsite,id,3,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-CHEESE'
  UNION ALL SELECT v_facility,v_reserve_one,id,1,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR'
  UNION ALL SELECT v_facility,v_reserve_two,id,2,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR'
  UNION ALL SELECT v_facility,v_reserve_two,id,4,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-MERGE-BAG';

  -- Three runs today: A targets 10 cases -> ceil(10*2/4)=5 batches -> 5*(50+25)=375 lb;
  -- B targets 2 -> 1 batch -> 1 bag of unconfirmed flour; C targets 4 -> 2 batches -> 2*20=40 lb.
  INSERT INTO v3.production_schedules(facility_id,production_date,revision,plan,updated_by) VALUES
    (v_facility,v_today,1,jsonb_build_object('productionStartTime','06:00','breaks','[]'::jsonb,'runs',jsonb_build_array(
      jsonb_build_object('id','96000000-0000-4000-8000-0000000000a1','productCode','CV34-PIZZA-A',
        'productionSetupCode','CV34-SETUP-A','runTemplateCode','CV34-TEMPLATE','targetCases',10,'notes',''),
      jsonb_build_object('id','96000000-0000-4000-8000-0000000000a2','productCode','CV34-PIZZA-B',
        'productionSetupCode','CV34-SETUP-B','runTemplateCode','CV34-TEMPLATE','targetCases',2,'notes',''),
      jsonb_build_object('id','96000000-0000-4000-8000-0000000000a3','productCode','CV34-PIZZA-C',
        'productionSetupCode','CV34-SETUP-C','runTemplateCode','CV34-TEMPLATE','targetCases',4,'notes',''))),v_actor);

  -- Resolver: merge chains, case-insensitivity, unknown code, NULL, cycle safety.
  IF v3.resolve_ingredient_code(v_facility,'ING-OLD') IS DISTINCT FROM 'ING-FLOUR' THEN
    RAISE EXCEPTION 'Merge chain was not followed to the canonical ingredient.';
  END IF;
  IF v3.resolve_ingredient_code(v_facility,'ing-flour') IS DISTINCT FROM 'ING-FLOUR' THEN
    RAISE EXCEPTION 'Resolver was not case-insensitive.';
  END IF;
  IF v3.resolve_ingredient_code(v_facility,'NO-SUCH-INGREDIENT') IS NOT NULL THEN
    RAISE EXCEPTION 'Unknown ingredient code did not resolve to NULL.';
  END IF;
  IF v3.resolve_ingredient_code(v_facility,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'NULL ingredient code did not resolve to NULL.';
  END IF;
  IF v3.resolve_ingredient_code(v_facility,'ING-CYC-A') IS DISTINCT FROM 'ING-CYC-A'
     OR v3.resolve_ingredient_code(v_facility,'ING-CYC-B') IS DISTINCT FROM 'ING-CYC-B' THEN
    RAISE EXCEPTION 'Merge cycle did not close back on the starting row.';
  END IF;

  -- CHECK: conversion factor must be NULL (unconfirmed) or strictly positive.
  BEGIN
    UPDATE v3.products SET conversion_factor=0 WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR';
    RAISE EXCEPTION 'A zero conversion factor was accepted.';
  EXCEPTION WHEN SQLSTATE '23514' THEN NULL;
  END;
  BEGIN
    UPDATE v3.products SET conversion_factor=-5 WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR';
    RAISE EXCEPTION 'A negative conversion factor was accepted.';
  EXCEPTION WHEN SQLSTATE '23514' THEN NULL;
  END;
  UPDATE v3.products SET conversion_factor=NULL
  WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR';
  IF EXISTS (SELECT 1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR' AND conversion_factor IS NOT NULL) THEN
    RAISE EXCEPTION 'Unlinking the conversion factor was not accepted.';
  END IF;
  UPDATE v3.products SET conversion_factor=50
  WHERE facility_id=v_facility AND code='CV34-BAG-FLOUR';

  v_guidance := v3.warehouse_guidance(v_facility);

  -- Existing guidance sections survive the in-place replacement.
  IF NOT (v_guidance ? 'cycleCounts' AND v_guidance ? 'warehouseNeeds' AND v_guidance ? 'transferGuidance'
          AND v_guidance ? 'switchovers' AND v_guidance ? 'settings') THEN
    RAISE EXCEPTION 'warehouse_guidance lost existing sections: %',v_guidance;
  END IF;

  IF jsonb_typeof(v_guidance->'coverage') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_guidance->'coverage') <> 3 THEN
    RAISE EXCEPTION 'Coverage section did not contain exactly the three fixture groups: %',v_guidance->'coverage';
  END IF;

  v_row := v_guidance->'coverage'->0;
  IF v_row->>'ingredientCode' IS DISTINCT FROM 'ING-CHEESE'
     OR v_row->>'ingredientName' IS DISTINCT FROM 'Coverage Cheese'
     OR v_row->>'status' IS DISTINCT FROM 'covered'
     OR v_row->>'needed' IS DISTINCT FROM '40'
     OR v_row->>'covered' IS DISTINCT FROM '60'
     OR v_row->>'linkedProducts' IS DISTINCT FROM '1'
     OR (v_row->>'hasUnconfirmed')::boolean THEN
    RAISE EXCEPTION 'Covered group was misreported: %',v_row;
  END IF;

  v_row := v_guidance->'coverage'->1;
  IF v_row->>'ingredientCode' IS DISTINCT FROM 'ING-FLOUR'
     OR v_row->>'ingredientName' IS DISTINCT FROM 'Flour'
     OR v_row->>'status' IS DISTINCT FROM 'short'
     OR v_row->>'needed' IS DISTINCT FROM '375'
     OR v_row->>'covered' IS DISTINCT FROM '225'
     OR v_row->>'linkedProducts' IS DISTINCT FROM '2'
     OR (v_row->>'hasUnconfirmed')::boolean
     OR v_row->>'transferable' IS DISTINCT FROM '150' THEN
    RAISE EXCEPTION 'Short flour group was misreported: %',v_row;
  END IF;
  IF jsonb_array_length(v_row->'transferSources') <> 1
     OR v_row->'transferSources'->0->>'warehouseName' IS DISTINCT FROM 'CV34 Reserve Two'
     OR v_row->'transferSources'->0->>'quantity' IS DISTINCT FROM '150' THEN
    RAISE EXCEPTION 'Greedy capped transfer allocation was misreported: %',v_row->'transferSources';
  END IF;

  v_row := v_guidance->'coverage'->2;
  IF v_row->>'ingredientCode' IS DISTINCT FROM 'ING-UNCONF'
     OR v_row->>'ingredientName' IS DISTINCT FROM 'Unconfirmed Flour'
     OR v_row->>'status' IS DISTINCT FROM 'conversion'
     OR v_row->>'needed' IS DISTINCT FROM '0'
     OR v_row->>'covered' IS DISTINCT FROM '0'
     OR v_row->>'linkedProducts' IS DISTINCT FROM '1'
     OR NOT (v_row->>'hasUnconfirmed')::boolean
     OR jsonb_array_length(v_row->'transferSources') <> 0 THEN
    RAISE EXCEPTION 'Conversion-needed group was misreported: %',v_row;
  END IF;

  -- An unconfirmed factor never feeds the covered math even when stock exists.
  INSERT INTO v3.inventory_balances(facility_id,warehouse_id,product_id,quantity,revision)
  SELECT v_facility,v_onsite,id,7,1 FROM v3.products WHERE facility_id=v_facility AND code='CV34-UNCONF'
  ON CONFLICT (facility_id,warehouse_id,product_id) DO UPDATE SET quantity=7,revision=inventory_balances.revision+1;
  v_guidance := v3.warehouse_guidance(v_facility);
  v_row := v_guidance->'coverage'->2;
  IF v_row->>'status' IS DISTINCT FROM 'conversion' OR v_row->>'covered' IS DISTINCT FROM '0' THEN
    RAISE EXCEPTION 'Unconfirmed factor leaked into coverage math: %',v_row;
  END IF;

  -- Linking a product into a covered group raises linkedProducts and
  -- hasUnconfirmed, but v1's ladder checks covered >= needed before
  -- hasUnconfirmed, so the group stays covered.
  INSERT INTO v3.products(facility_id,code,name,base_unit,active,production_ingredient_code,conversion_factor)
  VALUES (v_facility,'CV34-PENDING','Pending bag','bag',true,'ING-CHEESE',NULL);
  v_guidance := v3.warehouse_guidance(v_facility);
  v_row := v_guidance->'coverage'->0;
  IF v_row->>'ingredientCode' IS DISTINCT FROM 'ING-CHEESE'
     OR v_row->>'status' IS DISTINCT FROM 'covered'
     OR v_row->>'linkedProducts' IS DISTINCT FROM '2'
     OR NOT (v_row->>'hasUnconfirmed')::boolean THEN
    RAISE EXCEPTION 'Newly linked unconfirmed product was misreported: %',v_row;
  END IF;
  DELETE FROM v3.products WHERE facility_id=v_facility AND code='CV34-PENDING';
END
$$;

ROLLBACK;
