-- Recurring-source staging for re-uploaded workbooks.
--
-- Managers maintain setup and schedule workbooks over time and re-upload new
-- versions. Staging now recognizes recurrence instead of treating every upload
-- as a brand-new import:
--
--   1. Unchanged re-upload: staging a file whose content hash matches the
--      newest not-undone import in its lineage returns outcome 'unchanged'
--      with the prior import's identity; nothing is inserted. A lineage whose
--      imports were all undone (or that was superseded by newer content) can
--      be staged again, so deliberate re-apply and rollback both still work.
--   2. Schedule duplicate merge: rows in one uploaded schedule that carry the
--      same run ID for the same production date (the deterministic workbook
--      preview assigns duplicate order lines one shared run ID) are one
--      production run. targetCases values add together, notes join with a
--      separator, and every contributing source row is kept as mergedFrom
--      provenance for review. Contributors must agree on the run's
--      product/setup/template identity, conflicting rows fail closed, and
--      merge happens before schedule validation so oversized or invalid sums
--      reject like any other invalid canonical row.
--
-- Both functions keep their signatures, replay semantics, and receipts; no
-- table changes. CREATE OR REPLACE preserves existing grants (0027 default
-- privileges continue to cover the runtime role).

BEGIN;

CREATE OR REPLACE FUNCTION v3.stage_schedule_import(
  p_facility_id uuid, p_actor_id uuid, p_import_id uuid,
  p_request_id text, p_request_hash text, p_source jsonb, p_runs jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_existing v3.schedule_imports%ROWTYPE;
  v_prior_import_id uuid;
  v_prior_sha text;
  v_prior_parser text;
  v_row jsonb;
  v_merged_runs jsonb;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_facility_id IS NULL OR p_actor_id IS NULL OR p_import_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM v3.facility_scope WHERE singleton AND facility_id = p_facility_id) THEN
    RAISE EXCEPTION 'Invalid schedule import scope' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL OR length(p_request_id) NOT BETWEEN 1 AND 200
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR jsonb_typeof(p_source) IS DISTINCT FROM 'object'
     OR p_source - ARRAY['fileName','sha256','parserVersion'] <> '{}'::jsonb
     OR NOT (p_source ?& ARRAY['fileName','sha256','parserVersion'])
     OR jsonb_typeof(p_source->'fileName') IS DISTINCT FROM 'string'
     OR length(btrim(p_source->>'fileName')) NOT BETWEEN 1 AND 160
     OR jsonb_typeof(p_source->'sha256') IS DISTINCT FROM 'string'
     OR p_source->>'sha256' !~ '^[0-9a-f]{64}$'
     OR p_source->>'parserVersion' <> 'v1-schedule-import/1'
     OR jsonb_typeof(p_runs) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_runs) NOT BETWEEN 1 AND 2000
     OR pg_column_size(p_source) > 65536 OR pg_column_size(p_runs) > 4194304 THEN
    RAISE EXCEPTION 'Invalid canonical schedule import' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_existing FROM v3.schedule_imports
    WHERE facility_id = p_facility_id AND actor_id = p_actor_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.request_hash <> p_request_hash OR v_existing.import_id <> p_import_id THEN
      RAISE EXCEPTION 'Schedule import request ID was reused with different details' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('outcome','staged','replayed',true)
      || v3.get_schedule_import(p_facility_id, p_import_id);
  END IF;
  -- Unchanged re-upload: the newest import that still has at least one
  -- not-undone date defines the current content of this recurring lineage.
  -- Matching its hash means the upload adds nothing; an older hash stages
  -- normally so rollback remains possible.
  SELECT i.import_id, i.source->>'sha256', i.source->>'parserVersion'
  INTO v_prior_import_id, v_prior_sha, v_prior_parser
  FROM v3.schedule_imports i
  WHERE i.facility_id = p_facility_id
    AND EXISTS (
      SELECT 1 FROM v3.schedule_import_dates d
      WHERE d.facility_id = i.facility_id AND d.import_id = i.import_id
        AND d.status <> 'undone'
    )
  ORDER BY i.created_at DESC, i.import_id DESC
  LIMIT 1;
  IF v_prior_sha = p_source->>'sha256'
     AND v_prior_parser = p_source->>'parserVersion' THEN
    RETURN jsonb_build_object('outcome','unchanged','replayed',false)
      || v3.get_schedule_import(p_facility_id, v_prior_import_id);
  END IF;
  FOR v_row IN SELECT value FROM jsonb_array_elements(p_runs) LOOP
    IF jsonb_typeof(v_row) IS DISTINCT FROM 'object'
       OR v_row - ARRAY['date','id','productCode','productionSetupCode','runTemplateCode','targetCases','notes','source','mergedFrom'] <> '{}'::jsonb
       OR NOT (v_row ?& ARRAY['date','id','productCode','productionSetupCode','runTemplateCode','targetCases','notes','source'])
       OR jsonb_typeof(v_row->'date') IS DISTINCT FROM 'string'
       OR v_row->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       OR jsonb_typeof(v_row->'targetCases') IS DISTINCT FROM 'number'
       OR jsonb_typeof(v_row->'source') IS DISTINCT FROM 'object'
       OR (v_row->'source') - ARRAY['workbook','sheet','row','cells'] <> '{}'::jsonb
       OR NOT ((v_row->'source') ?& ARRAY['workbook','sheet','row','cells'])
       OR v_row->'source'->>'workbook' <> p_source->>'fileName'
       OR jsonb_typeof(v_row->'source'->'sheet') IS DISTINCT FROM 'string'
       OR length(btrim(v_row->'source'->>'sheet')) NOT BETWEEN 1 AND 200
       OR jsonb_typeof(v_row->'source'->'row') IS DISTINCT FROM 'number'
       OR (v_row->'source'->>'row') !~ '^[1-9][0-9]{0,4}$'
       OR (v_row->'source'->>'row')::integer > 20000
       OR jsonb_typeof(v_row->'source'->'cells') IS DISTINCT FROM 'object'
       OR NOT ((v_row->'source'->'cells') ?& ARRAY['brand','flavor','targetCases'])
       OR (v_row->'source'->'cells') - ARRAY['brand','flavor','targetCases','date'] <> '{}'::jsonb
       OR EXISTS (
         SELECT 1 FROM jsonb_each(v_row->'source'->'cells') cell
         WHERE jsonb_typeof(cell.value) IS DISTINCT FROM 'string'
            OR (cell.value #>> '{}') !~ '^[A-Za-z]{1,3}[1-9][0-9]{0,4}$'
       )
       OR (v_row ? 'mergedFrom' AND (
         jsonb_typeof(v_row->'mergedFrom') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_row->'mergedFrom') NOT BETWEEN 1 AND 2000
         OR EXISTS (
           SELECT 1 FROM jsonb_array_elements(v_row->'mergedFrom') item(value)
           WHERE jsonb_typeof(item.value) IS DISTINCT FROM 'object'
              OR item.value - ARRAY['sheet','row'] <> '{}'::jsonb
              OR NOT (item.value ?& ARRAY['sheet','row'])
              OR jsonb_typeof(item.value->'sheet') IS DISTINCT FROM 'string'
              OR length(btrim(item.value->>'sheet')) NOT BETWEEN 1 AND 200
              OR jsonb_typeof(item.value->'row') IS DISTINCT FROM 'number'
              OR (item.value->>'row') !~ '^[1-9][0-9]{0,4}$'
              OR (item.value->>'row')::integer > 20000
         )
       )) THEN
      RAISE EXCEPTION 'Schedule import row or citation has an invalid shape' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  -- Rows resolving to the same run (same production date and run ID, as
  -- emitted by the deterministic workbook preview for duplicate order lines)
  -- merge into one canonical run: cases sum, notes join, and provenance
  -- records every contributing sheet row. Contributors must agree on the
  -- run's product/setup/template identity; conflicting rows fail closed.
  SELECT COALESCE(jsonb_agg(merged.final_run ORDER BY merged.first_ord), '[]'::jsonb) INTO v_merged_runs
  FROM (
    SELECT grouped.first_ord,
           grouped.run || CASE WHEN grouped.contributor_count > 1 THEN
             jsonb_build_object('mergedFrom', grouped.merged_from)
           ELSE '{}'::jsonb END AS final_run
    FROM (
      SELECT min(item.ordinality) AS first_ord,
             count(*) AS contributor_count,
             jsonb_agg(jsonb_build_object('sheet', item.value->'source'->>'sheet', 'row', (item.value->'source'->>'row')::integer) ORDER BY item.ordinality) AS merged_from,
             jsonb_build_object(
               'date', (array_agg(item.value ORDER BY item.ordinality))[1]->>'date',
               'id', (array_agg(item.value ORDER BY item.ordinality))[1]->>'id',
               'productCode', (array_agg(item.value ORDER BY item.ordinality))[1]->>'productCode',
               'productionSetupCode', (array_agg(item.value ORDER BY item.ordinality))[1]->>'productionSetupCode',
               'runTemplateCode', (array_agg(item.value ORDER BY item.ordinality))[1]->>'runTemplateCode',
               'targetCases', sum((item.value->>'targetCases')::numeric),
               'notes', COALESCE(left(string_agg(DISTINCT nullif(item.value->>'notes',''), ' · ' ORDER BY nullif(item.value->>'notes','')), 1500), ''),
               'source', (array_agg(item.value ORDER BY item.ordinality))[1]->'source'
             ) AS run
      FROM jsonb_array_elements(p_runs) WITH ORDINALITY AS item(value, ordinality)
      GROUP BY jsonb_build_array(item.value->>'date', item.value->>'id')
      HAVING count(DISTINCT jsonb_build_array(
        item.value->>'productCode', item.value->>'productionSetupCode', item.value->>'runTemplateCode'
      )) = 1
    ) grouped
  ) merged;
  IF jsonb_array_length(v_merged_runs) < (
    SELECT count(DISTINCT jsonb_build_array(value->>'date', value->>'id')) FROM jsonb_array_elements(p_runs)
  ) THEN
    RAISE EXCEPTION 'Schedule import rows claiming the same run disagree on its product or setup' USING ERRCODE = '22023';
  END IF;
  FOR v_row IN
    SELECT jsonb_agg(value - 'source' - 'date' - 'mergedFrom' ORDER BY value->>'id')
    FROM jsonb_array_elements(v_merged_runs) GROUP BY value->>'date'
  LOOP
    IF NOT v3.validate_production_schedule_runs(p_facility_id, v_row) THEN
      RAISE EXCEPTION 'Schedule import references or values are invalid' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  INSERT INTO v3.schedule_imports(
    facility_id, import_id, actor_id, request_id, request_hash, source, runs, created_at
  ) VALUES (
    p_facility_id, p_import_id, p_actor_id, p_request_id, p_request_hash, p_source, v_merged_runs, v_now
  );
  INSERT INTO v3.schedule_import_dates(facility_id, import_id, production_date)
    SELECT p_facility_id, p_import_id, (value->>'date')::date
    FROM jsonb_array_elements(v_merged_runs) GROUP BY value->>'date';
  RETURN jsonb_build_object('outcome','staged','replayed',false)
    || v3.get_schedule_import(p_facility_id, p_import_id);
END
$$;

CREATE OR REPLACE FUNCTION v3.stage_setup_catalog_import(
  p_facility_id uuid, p_actor_id uuid, p_request_id text, p_request_hash text,
  p_family text, p_records jsonb, p_source_summary jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_existing v3.setup_catalog_imports%ROWTYPE;
  v_prior v3.setup_catalog_imports%ROWTYPE;
  v_id uuid;
  v_row jsonb;
  v_stage_result jsonb;
BEGIN
  IF p_facility_id IS NULL OR p_actor_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM v3.facility_scope WHERE singleton AND facility_id = p_facility_id)
     OR p_request_id IS NULL OR length(btrim(p_request_id)) NOT BETWEEN 1 AND 200
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR v3.setup_catalog_table_name(p_family) IS NULL
     OR jsonb_typeof(p_records) <> 'array'
     OR jsonb_array_length(p_records) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Invalid setup catalog import' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_facility_id::text || ':' || p_actor_id::text || ':' || p_request_id, 0
  ));
  SELECT * INTO v_existing FROM v3.setup_catalog_imports
  WHERE facility_id = p_facility_id AND actor_id = p_actor_id AND request_id = p_request_id
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.request_hash <> p_request_hash OR v_existing.family <> p_family THEN
      RAISE EXCEPTION 'Import request ID was reused with different details' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object(
      'outcome', v_existing.status, 'importId', v_existing.id, 'family', v_existing.family,
      'rowCount', jsonb_array_length(v_existing.records), 'revision', v_existing.revision,
      'replayed', true, 'result', v_existing.result,
      'sourceSummary', v_existing.result->'sourceSummary'
    );
  END IF;
  IF p_source_summary IS NOT NULL AND (
    v3.setup_catalog_object_size(p_source_summary) <> 7
    OR NOT (p_source_summary ?& ARRAY[
      'sourceFamily','sourceSha256','parserVersion','sourceRows',
      'importedRows','skippedRows','unresolvedRows'
    ])
    OR p_source_summary->>'sourceFamily' NOT IN (
      'spec-sheets','premix-sheets','cheese-mix-specs',
      'shipping-guides','sauce-guides','dough-guides'
    )
    OR p_source_summary->>'sourceSha256' !~ '^[0-9a-f]{64}$'
    OR p_source_summary->>'parserVersion' <> 'v1-source-import/2'
    OR jsonb_typeof(p_source_summary->'sourceRows') <> 'number'
    OR jsonb_typeof(p_source_summary->'importedRows') <> 'number'
    OR jsonb_typeof(p_source_summary->'skippedRows') <> 'number'
    OR jsonb_typeof(p_source_summary->'unresolvedRows') <> 'number'
    OR (p_source_summary->>'sourceRows')::numeric NOT BETWEEN 0 AND 2000
    OR (p_source_summary->>'importedRows')::numeric <> jsonb_array_length(p_records)
    OR (p_source_summary->>'skippedRows')::numeric NOT BETWEEN 0 AND 2000
    OR (p_source_summary->>'unresolvedRows')::numeric NOT BETWEEN 0 AND 2000
    OR ((p_source_summary->>'sourceRows')::numeric % 1) <> 0
    OR ((p_source_summary->>'importedRows')::numeric % 1) <> 0
    OR ((p_source_summary->>'skippedRows')::numeric % 1) <> 0
    OR ((p_source_summary->>'unresolvedRows')::numeric % 1) <> 0
    OR ((p_source_summary->>'sourceFamily' = 'premix-sheets') <> (p_family = 'mixes'))
    OR (p_source_summary->>'sourceFamily' <> 'premix-sheets' AND p_family <> 'run-templates')
  ) THEN
    RAISE EXCEPTION 'Invalid source import summary' USING ERRCODE = '22023';
  END IF;
  -- Recurring re-upload: when this exact source content is already the
  -- newest not-undone import in this family lineage, skip staging and return
  -- the lineage-head import. Fully-undone lineage heads stage normally, and a
  -- later superseding sha makes older content re-uploadable.
  IF p_source_summary IS NOT NULL THEN
    SELECT * INTO v_prior FROM v3.setup_catalog_imports prior
    WHERE prior.facility_id = p_facility_id AND prior.family = p_family
      AND prior.status <> 'undone'
      AND prior.result->'sourceSummary'->>'sourceSha256' IS NOT NULL
    ORDER BY prior.created_at DESC, prior.id DESC
    LIMIT 1;
    IF v_prior.result->'sourceSummary'->>'sourceSha256' = p_source_summary->>'sourceSha256'
       AND v_prior.result->'sourceSummary'->>'parserVersion' = p_source_summary->>'parserVersion' THEN
      RETURN jsonb_build_object(
        'outcome', 'unchanged', 'importId', v_prior.id, 'family', v_prior.family,
        'rowCount', jsonb_array_length(v_prior.records), 'replayed', false,
        'sourceSummary', v_prior.result->'sourceSummary'
      );
    END IF;
  END IF;
  FOR v_row IN SELECT value FROM jsonb_array_elements(p_records) LOOP
    IF jsonb_typeof(v_row) <> 'object'
       OR v3.setup_catalog_object_size(v_row) <> (CASE WHEN p_source_summary IS NULL THEN 3 ELSE 5 END)
       OR NOT (v_row ?& ARRAY['code', 'name', 'data'])
       OR (p_source_summary IS NOT NULL AND (
         NOT (v_row ?& ARRAY['source', 'sourceDetails'])
         OR jsonb_typeof(v_row->'source') <> 'object'
         OR v3.setup_catalog_object_size(v_row->'source') <> 2
         OR NOT ((v_row->'source') ?& ARRAY['workbook', 'cell'])
         OR jsonb_typeof(v_row->'source'->'workbook') <> 'string'
         OR jsonb_typeof(v_row->'source'->'cell') <> 'string'
         OR length(btrim(v_row->'source'->>'workbook')) NOT BETWEEN 1 AND 180
         OR length(btrim(v_row->'source'->>'cell')) NOT BETWEEN 1 AND 240
         OR jsonb_typeof(v_row->'sourceDetails') NOT IN ('object', 'null')
       ))
       OR jsonb_typeof(v_row->'code') <> 'string'
       OR jsonb_typeof(v_row->'name') <> 'string'
       OR jsonb_typeof(v_row->'data') <> 'object'
       OR length(btrim(v_row->>'code')) NOT BETWEEN 1 AND 80
       OR length(btrim(v_row->>'name')) NOT BETWEEN 1 AND 200 THEN
      RAISE EXCEPTION 'Setup catalog row has an invalid shape' USING ERRCODE = '22023';
    END IF;
    IF
      (p_family = 'ingredients' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 5
        OR NOT ((v_row->'data') ?& ARRAY['categories','allergens','allergensReviewed','mergedIntoCode','enabled'])
        OR jsonb_typeof(v_row->'data'->'categories') <> 'array'
        OR jsonb_typeof(v_row->'data'->'allergens') <> 'array'
        OR jsonb_typeof(v_row->'data'->'allergensReviewed') <> 'boolean'
        OR jsonb_typeof(v_row->'data'->'enabled') <> 'boolean'
      ))
      OR (p_family = 'mixes' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 8
        OR NOT ((v_row->'data') ?& ARRAY['brand','flavor','batchSizeLbs','daysEarly','notes','isPrep','enabled','components'])
        OR jsonb_typeof(v_row->'data'->'components') <> 'array'
        OR jsonb_typeof(v_row->'data'->'isPrep') <> 'boolean'
        OR jsonb_typeof(v_row->'data'->'enabled') <> 'boolean'
      ))
      OR (p_family = 'die-types' AND v3.setup_catalog_object_size(v_row->'data') <> 0)
      OR (p_family = 'die-line-defaults' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 9
        OR NOT ((v_row->'data') ?& ARRAY[
          'crusts_per_cycle','cycle_speed','speed_adjustment','freezer_time','cases_per_layer',
          'pre_tunnel_min','post_tunnel_min','press_oven_min','frontline_min'
        ])
      ))
      OR (p_family = 'production-rules' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 11
        OR NOT ((v_row->'data') ?& ARRAY[
          'type','enforcement','enabled','field','min','max','attribute','before','after','bypass','checklist'
        ])
        OR v_row->'data'->>'type' NOT IN ('required-field','numeric-range','sequence')
        OR v_row->'data'->>'enforcement' NOT IN ('flexible','strict')
        OR jsonb_typeof(v_row->'data'->'enabled') <> 'boolean'
        OR jsonb_typeof(v_row->'data'->'bypass') <> 'array'
        OR jsonb_typeof(v_row->'data'->'checklist') <> 'array'
      ))
      OR (p_family = 'freezer-pull-items' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 4
        OR NOT ((v_row->'data') ?& ARRAY['ingredientName','ingredientCode','daysEarly','enabled'])
        OR jsonb_typeof(v_row->'data'->'ingredientName') <> 'string'
        OR jsonb_typeof(v_row->'data'->'daysEarly') <> 'number'
        OR jsonb_typeof(v_row->'data'->'enabled') <> 'boolean'
      ))
      OR (p_family = 'run-templates' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 3
        OR NOT ((v_row->'data') ?& ARRAY['brand','flavor','values'])
        OR jsonb_typeof(v_row->'data'->'values') <> 'object'
        OR EXISTS (
          SELECT 1 FROM jsonb_object_keys(v_row->'data'->'values') AS field(key)
          WHERE field.key <> ALL (ARRAY[
            'crustsPerCycle','cycleSpeed','speedAdjustment','approxLineSpeed','freezerTime','pizzasPerCase',
            'casesPerSkid','casesPerLayer','doughballsPerTray','crustsPerStack','doughBatchYield','crustsPerCase',
            'mixerLowSec','mixerHighSec','hopperSec','sauceOzPerPizza','sauceBarrelLbs',
            'app1OzPerPizza','app1BatchLbs','app2OzPerPizza','app2BatchLbs','app3OzPerPizza','app3BatchLbs',
            'app4OzPerPizza','app4BatchLbs','pep1Sticks','pep1OzPerPizza','pep1BatchLbs','pep2Sticks',
            'pep2OzPerPizza','pep2BatchLbs','pep1SticksB','pep1OzPerPizzaB','pep1BatchLbsB',
            'pep2SticksB','pep2OzPerPizzaB','pep2BatchLbsB','pep1Combined','app1Type','app2Type','app3Type',
            'app4Type','pep1Type','pep2Type','pep1TypeB','pep2TypeB','dieType','allergen','doughRecipeName',
            'targetDoughballWeight','doughRecipe','app1CheeseRecipeName','app1CheeseRecipe',
            'app2CheeseRecipeName','app2CheeseRecipe','app3CheeseRecipeName','app3CheeseRecipe',
            'app4CheeseRecipeName','app4CheeseRecipe','frontlineRecipeName','frontlineRecipe','cartoned',
            'labelPosition','cartonsPerCase','cartonSize','labelsPerRoll','topLabelsPerRoll',
            'bottomLabelsPerRoll','circles','shipper','skidStacking','gripSheets','slipSheets',
            'preTunnelMin','pressOvenMin','frontlineMin','postTunnelMin'
          ])
        )
      ))
      OR (p_family = 'manager-lists' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 2
        OR NOT ((v_row->'data') ?& ARRAY['key','value'])
        OR v_row->'data'->>'key' <> v_row->>'code'
        OR v_row->>'code' <> ALL (ARRAY[
          'run-calc-brands','run-calc-brand-flavors','run-calc-flavors','run-calc-ingredient-types','run-calc-pep-types',
          'run-calc-die-types','run-calc-cheese-ingredients','run-calc-dough-ingredients',
          'run-calc-frontline-ingredients','run-calc-mix-ingredients','run-calc-dough-recipe-names',
          'run-calc-dough-recipe-presets','run-calc-frontline-recipe-names','run-calc-frontline-recipe-presets',
          'run-calc-cheese-recipe-names','run-calc-cheese-recipe-presets','run-calc-mix-recipe-names',
          'run-calc-stop-reasons','run-calc-circles','run-calc-shippers','run-calc-skid-stacking',
          'run-calc-grip-sheets','run-calc-shift-start-time','run-calc-production-start-time'
        ])
      ))
      OR (p_family = 'aliases' AND (
        v3.setup_catalog_object_size(v_row->'data') <> 6
        OR NOT ((v_row->'data') ?& ARRAY['aliasType','kind','externalName','canonicalName','context','brand'])
        OR v_row->'data'->>'aliasType' NOT IN ('spec','merge')
        OR jsonb_typeof(v_row->'data'->'externalName') <> 'string'
        OR jsonb_typeof(v_row->'data'->'canonicalName') <> 'string'
      ))
    THEN
      RAISE EXCEPTION 'Setup catalog data is outside the approved family field map' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF (SELECT count(DISTINCT lower(value->>'code')) FROM jsonb_array_elements(p_records))
     <> jsonb_array_length(p_records) THEN
    RAISE EXCEPTION 'Import contains duplicate codes' USING ERRCODE = '22023';
  END IF;
  v_stage_result := CASE WHEN p_source_summary IS NULL THEN NULL
    ELSE jsonb_build_object('sourceSummary', p_source_summary) END;
  INSERT INTO v3.setup_catalog_imports(
    facility_id, actor_id, request_id, request_hash, family, records, result
  )
  VALUES (p_facility_id, p_actor_id, p_request_id, p_request_hash, p_family, p_records, v_stage_result)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object(
    'outcome', 'staged', 'importId', v_id, 'family', p_family,
    'rowCount', jsonb_array_length(p_records), 'revision', 1, 'replayed', false,
    'sourceSummary', p_source_summary
  );
END
$$;;

COMMENT ON TABLE v3.schedule_imports IS
  'Immutable canonical schedule reviews with source hash/parser pins, row citations, and same-run mergedFrom provenance; no workbook bytes.';
COMMENT ON FUNCTION v3.stage_schedule_import(uuid,uuid,uuid,text,text,jsonb,jsonb) IS
  'Stages a canonical schedule review; unchanged re-uploads of the current lineage hash return outcome unchanged, and rows resolving to the same run merge with summed cases.';
-- The stored review rows may carry mergedFrom provenance; Apply forwards live
-- plan fields only, so the provenance key is stripped alongside source pins.
CREATE OR REPLACE FUNCTION v3.apply_schedule_import(
  p_facility_id uuid, p_actor_id uuid, p_import_id uuid, p_date date,
  p_request_id text, p_request_hash text, p_expected_revision bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_import v3.schedule_imports%ROWTYPE;
  v_state v3.schedule_import_dates%ROWTYPE;
  v_receipt v3.schedule_import_action_receipts%ROWTYPE;
  v_before jsonb;
  v_after jsonb;
  v_after_runs jsonb;
  v_runs jsonb;
  v_created jsonb;
  v_updated jsonb;
  v_result jsonb;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_facility_id IS NULL OR p_actor_id IS NULL OR p_import_id IS NULL OR p_date IS NULL
     OR p_request_id IS NULL OR length(p_request_id) NOT BETWEEN 1 AND 200
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'Invalid schedule import Apply request' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_facility_id::text || ':schedule-import:' || p_import_id::text, 0));
  SELECT * INTO v_receipt FROM v3.schedule_import_action_receipts
    WHERE facility_id = p_facility_id AND actor_id = p_actor_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_receipt.request_hash <> p_request_hash OR v_receipt.import_id <> p_import_id
       OR v_receipt.production_date <> p_date OR v_receipt.action <> 'apply' THEN
      RAISE EXCEPTION 'Schedule import request ID was reused with different details' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('outcome','accepted','replayed',true,'productionDate',p_date)
      || jsonb_build_object('schedule',v3.get_production_schedule(p_facility_id,p_date))
      || v3.get_schedule_import(p_facility_id,p_import_id);
  END IF;
  SELECT * INTO v_import FROM v3.schedule_imports
    WHERE facility_id = p_facility_id AND import_id = p_import_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Schedule import not found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO v_state FROM v3.schedule_import_dates
    WHERE facility_id = p_facility_id AND import_id = p_import_id AND production_date = p_date FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Schedule import date not found' USING ERRCODE = 'P0002'; END IF;
  IF v_state.status = 'applied' THEN
    RAISE EXCEPTION 'Schedule import date is already applied' USING ERRCODE = '55000';
  END IF;
  v_before := v3.get_production_schedule(p_facility_id, p_date);
  SELECT jsonb_agg(value - 'source' - 'date' - 'mergedFrom' ORDER BY ordinality) INTO v_runs
    FROM jsonb_array_elements(v_import.runs) WITH ORDINALITY AS item(value,ordinality)
    WHERE value->>'date' = p_date::text;
  v_result := v3.apply_production_schedule_command(
    p_facility_id, p_actor_id, p_date, p_request_id, p_request_hash,
    p_expected_revision, jsonb_build_object('type','merge-import','runs',v_runs)
  );
  IF v_result->>'outcome' <> 'accepted' THEN
    RETURN v_result || jsonb_build_object('productionDate',p_date)
      || v3.get_schedule_import(p_facility_id,p_import_id);
  END IF;
  v_after := v3.get_production_schedule(p_facility_id, p_date);
  SELECT plan->'runs' INTO v_after_runs FROM v3.production_schedules
    WHERE facility_id = p_facility_id AND production_date = p_date;
  SELECT COALESCE(jsonb_agg(run.value ORDER BY run.ordinality), '[]'::jsonb) INTO v_created
    FROM jsonb_array_elements(v_after_runs) WITH ORDINALITY AS run(value,ordinality)
    WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(v_runs) incoming WHERE incoming.value->>'id' = run.value->>'id')
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_before->'runs') previous WHERE previous.value->>'id' = run.value->>'id');
  SELECT COALESCE(jsonb_agg(run.value->>'id' ORDER BY run.ordinality), '[]'::jsonb) INTO v_updated
    FROM jsonb_array_elements(v_after->'runs') WITH ORDINALITY AS run(value,ordinality)
    WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(v_runs) incoming WHERE incoming.value->>'id' = run.value->>'id')
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_before->'runs') previous WHERE previous.value->>'id' = run.value->>'id');
  UPDATE v3.schedule_import_dates SET
    status = 'applied', created_runs = v_created, updated_run_ids = v_updated,
    apply_actor_id = p_actor_id, apply_request_id = p_request_id, applied_at = v_now,
    undo_actor_id = NULL, undo_request_id = NULL, undone_at = NULL
    WHERE facility_id = p_facility_id AND import_id = p_import_id AND production_date = p_date;
  INSERT INTO v3.schedule_import_action_receipts(
    facility_id,actor_id,request_id,request_hash,import_id,production_date,action,created_at
  ) VALUES (p_facility_id,p_actor_id,p_request_id,p_request_hash,p_import_id,p_date,'apply',v_now);
  RETURN jsonb_build_object(
    'outcome','accepted','replayed',false,'productionDate',p_date,
    'schedule',v_after,'createdRunCount',jsonb_array_length(v_created),
    'updatedRunCount',jsonb_array_length(v_updated)
  ) || v3.get_schedule_import(p_facility_id,p_import_id);
END
$$;

COMMENT ON FUNCTION v3.stage_setup_catalog_import(uuid,uuid,text,text,text,jsonb,jsonb) IS
  'Stages a manager-reviewed setup import; unchanged re-uploads of the current lineage source hash return outcome unchanged.';

COMMIT;
