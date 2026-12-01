-- Slice 6: production-conversion coverage (v1 computeWarehouseCoverage port).
--
-- v1 (Production-run-calculator) links each warehouse inventory item to a
-- factory-wide production ingredient with a manager-confirmed conversion
-- factor (production units per inventory unit, e.g. 20 lbs per box); the
-- "Warehouse coverage before start" card compares today's ingredient demand
-- against onsite stock x confirmed factor, and per-ingredient status
-- (covered / short / conversion needed / missing link) plus capped greedy
-- transfer sources. v3's demand and stock are both keyed by product, so the
-- link lands on v3.products:
--
--   products.production_ingredient_code  -> v3.setup_ingredient_records.code
--     (nullable; merge chains are followed at read time, mirroring v1
--     resolveActiveIngredient; a product with no link groups under itself)
--   products.conversion_factor           production units per base unit;
--     NULL means a manager has not confirmed the conversion yet, exactly
--     like v1 where conversionConfirmed = factor != null && factor > 0 is
--     derived at serialize time. The CHECK folds v1's > 0 rule into the
--     column, so confirmed is simply "NOT NULL".
--
-- Coverage itself extends v3.warehouse_guidance in place: today's scheduled
-- runs' recipe ingredient lines (production_date = factory today, matching
-- the existing transfer section's window) grouped by canonical ingredient,
-- quantities converted to production units with the confirmed factor;
-- onsite = the active is_production warehouse, offsite = the rest, status
-- ladder and greedy transfer allocation ported expression-for-expression.
-- Linked products include every product linked to the group's ingredient
-- (v1 counts all linked items, not only demanded ones); an unlinked
-- demanded product forms its own single-product group. 'missing link' is
-- structurally unreachable in v3 (demand always resolves to a concrete
-- product, which is its own minimal group) but stays in the status enum for
-- v1 parity. Because v3 recipe lines carry base units, a group whose
-- quantities were factor-converted reports unit NULL (the production unit
-- lives in the confirmed factor, not on the ingredient record); an unlinked
-- self-group reports its product's base unit.
--
-- v3.resolve_ingredient_code is a new helper (seen-set + hop cap, v1
-- MAX_MERGE_HOPS = 8 parity; a dangling merge pointer stops at the current
-- row; a merge cycle closes back on the starting row because v1 checks
-- the seen-set before each hop, not the hop target). Runtime-role grants
-- are automatic via 0027 default privileges; the harness role list in
-- db/run-local-tests.sh gains an explicit entry.

BEGIN;

ALTER TABLE v3.products
  ADD COLUMN production_ingredient_code text,
  ADD COLUMN conversion_factor numeric(20,6),
  ADD CONSTRAINT products_production_ingredient_fk
    FOREIGN KEY (facility_id, production_ingredient_code)
    REFERENCES v3.setup_ingredient_records (facility_id, code)
    ON DELETE RESTRICT ON UPDATE CASCADE
    DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT products_conversion_factor_positive
    CHECK (conversion_factor IS NULL OR conversion_factor > 0);

CREATE FUNCTION v3.resolve_ingredient_code(p_facility_id uuid, p_code text)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_current text;
  v_merged text;
  v_next text;
  v_next_merged text;
  v_seen text[] := ARRAY[]::text[];
  v_hops integer := 0;
BEGIN
  IF p_facility_id IS NULL OR p_code IS NULL THEN RETURN NULL; END IF;
  SELECT code, merged_into_code INTO v_current, v_merged
  FROM v3.setup_ingredient_records
  WHERE facility_id = p_facility_id AND lower(code) = lower(btrim(p_code));
  IF NOT FOUND THEN RETURN NULL; END IF;
  WHILE v_merged IS NOT NULL
    AND NOT (lower(v_current) = ANY (SELECT lower(u) FROM unnest(v_seen) AS u))
    AND v_hops < 8
  LOOP
    v_seen := v_seen || v_current;
    SELECT code, merged_into_code INTO v_next, v_next_merged
    FROM v3.setup_ingredient_records
    WHERE facility_id = p_facility_id AND lower(code) = lower(v_merged);
    IF NOT FOUND THEN
      v_merged := NULL; -- dangling merge pointer: stop at the current row (v1 parity)
    ELSE
      v_current := v_next;
      v_merged := v_next_merged;
    END IF;
    v_hops := v_hops + 1;
  END LOOP;
  RETURN v_current;
END
$$;

CREATE OR REPLACE FUNCTION v3.warehouse_guidance(p_facility_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, v3
AS $$
DECLARE
  v_today date;
  v_soon_days integer;
  v_settings_revision bigint;
  v_cycle_counts jsonb;
  v_groups jsonb := '[]'::jsonb;
  v_schedule record;
  v_run jsonb;
  v_items jsonb;
  v_reorder_points jsonb;
  v_reorder jsonb;
  v_use_first jsonb;
  v_needs jsonb;
  v_warnings jsonb;
  v_transfer jsonb;
  v_switchovers jsonb;
  v_coverage jsonb;
BEGIN
  IF p_facility_id IS NULL OR NOT EXISTS (SELECT 1 FROM v3.facility_scope WHERE singleton AND facility_id = p_facility_id) THEN
    RAISE EXCEPTION 'Invalid facility scope' USING ERRCODE = '42501';
  END IF;
  v_today := (clock_timestamp() AT TIME ZONE 'America/Chicago')::date;
  SELECT COALESCE(s.expiry_soon_days,7),COALESCE(s.revision,0) INTO v_soon_days,v_settings_revision
    FROM (SELECT 1) AS scope LEFT JOIN v3.warehouse_guidance_settings s ON s.facility_id=p_facility_id;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'section', section, 'cadenceDays', cadence_days, 'enabled', enabled,
    'lastCountedOn', last_counted_on, 'revision', revision,
    'due', enabled AND (last_counted_on IS NULL OR v_today - last_counted_on >= cadence_days),
    'overdueDays', CASE WHEN enabled AND last_counted_on IS NOT NULL
      THEN GREATEST(v_today - last_counted_on - cadence_days, 0) ELSE NULL END
  ) ORDER BY NOT enabled, NOT (enabled AND (last_counted_on IS NULL OR v_today - last_counted_on >= cadence_days)),
    last_counted_on IS NOT NULL,
    CASE WHEN last_counted_on IS NULL THEN 0 ELSE v_today - last_counted_on - cadence_days END DESC,
    lower(section)), '[]'::jsonb)
  INTO v_cycle_counts FROM v3.cycle_count_schedules WHERE facility_id = p_facility_id;

  FOR v_schedule IN
    SELECT * FROM v3.production_schedules
    WHERE facility_id = p_facility_id AND production_date >= v_today
      AND production_date <= v_today + COALESCE((SELECT max((data->>'daysEarly')::integer) FROM v3.setup_freezer_pull_records
        WHERE facility_id = p_facility_id AND data->>'enabled' = 'true'), 0)
    ORDER BY production_date
  LOOP
    FOR v_run IN SELECT value FROM jsonb_array_elements(v_schedule.plan->'runs') LOOP
      v_items := v3.scheduled_freezer_pull_lines(p_facility_id, v_schedule.production_date, v_run, v_today);
      IF jsonb_array_length(v_items) > 0 THEN
        v_groups := v_groups || jsonb_build_array(jsonb_build_object(
          'productionDate', v_schedule.production_date, 'runId', v_run->>'id',
          'productCode', v_run->>'productCode', 'targetCases', (v_run->>'targetCases')::integer,
          'effectiveTargetCases',v3.scheduled_effective_target(p_facility_id,v_schedule.production_date,v_run),'items', v_items
        ));
      END IF;
    END LOOP;
  END LOOP;

  WITH demand AS MATERIALIZED (
    SELECT d.* FROM v3.production_schedules s
    CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
    CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
    WHERE s.facility_id=p_facility_id AND s.production_date>=v_today
  ), grouped AS (
    SELECT area,product_id,min(product_code) product_code,min(product_name) product_name,
      CASE WHEN count(DISTINCT unit)=1 THEN min(unit) ELSE NULL END unit,
      CASE WHEN bool_and(resolved) AND count(DISTINCT unit)=1 THEN v3.inventory_quantity_text(sum(quantity)) ELSE NULL END quantity,
      bool_and(resolved) AND count(DISTINCT unit)=1 resolved,
      jsonb_agg(jsonb_build_object('scheduleRunId',schedule_run_id,'productionDate',production_date,
        'runLabel',run_label,'quantity',v3.inventory_quantity_text(quantity),'resolved',resolved,
        'warning',warning) ORDER BY production_date,run_label) runs
    FROM demand WHERE product_id IS NOT NULL
    GROUP BY area,product_id
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('area',area,'items',items) ORDER BY CASE area
    WHEN 'Dough' THEN 1 WHEN 'Sauce' THEN 2 WHEN 'Frontline' THEN 3 ELSE 4 END),'[]'::jsonb)
  INTO v_needs FROM (
    SELECT area,jsonb_agg(jsonb_build_object('productId',product_id,'productCode',product_code,
      'productName',product_name,'unit',unit,'quantity',quantity,'resolved',resolved,'runs',runs)
      ORDER BY lower(product_name),product_code) items
    FROM grouped GROUP BY area
  ) areas;
  WITH demand AS MATERIALIZED (
    SELECT d.* FROM v3.production_schedules s
    CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
    CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
    WHERE s.facility_id=p_facility_id AND s.production_date>=v_today
  )
  SELECT COALESCE(jsonb_agg(DISTINCT run_label || ': ' || warning),'[]'::jsonb) INTO v_warnings
    FROM demand WHERE warning IS NOT NULL;

  WITH demand AS (
    SELECT product_id,sum(quantity) quantity FROM (
      SELECT d.* FROM v3.production_schedules s
      CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
      CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
      WHERE s.facility_id=p_facility_id AND s.production_date>=v_today
    ) all_demand WHERE product_id IS NOT NULL AND resolved GROUP BY product_id
  ), stock AS (
    SELECT product_id,sum(quantity) quantity FROM v3.inventory_balances WHERE facility_id=p_facility_id GROUP BY product_id
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('productId',p.id,'productCode',p.code,'productName',p.name,
    'unit',p.base_unit,'onHand',v3.inventory_quantity_text(COALESCE(st.quantity,0)),
    'scheduledDemand',v3.inventory_quantity_text(COALESCE(d.quantity,0)),
    'projectedOnHand',v3.inventory_quantity_text(COALESCE(st.quantity,0)-COALESCE(d.quantity,0)),
    'threshold',v3.inventory_quantity_text(rp.threshold),
    'suggestedQuantity',v3.inventory_quantity_text(GREATEST(1,ceil(rp.threshold-(COALESCE(st.quantity,0)-COALESCE(d.quantity,0))-0.000001))))
    ORDER BY lower(p.name),p.code),'[]'::jsonb)
  INTO v_reorder FROM v3.inventory_reorder_points rp JOIN v3.products p ON p.facility_id=rp.facility_id AND p.id=rp.product_id AND p.active
  LEFT JOIN stock st ON st.product_id=p.id LEFT JOIN demand d ON d.product_id=p.id
  WHERE rp.facility_id=p_facility_id AND rp.threshold>0
    AND COALESCE(st.quantity,0)-COALESCE(d.quantity,0)<=rp.threshold+0.000001;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('lotId',l.id,'productId',p.id,'productCode',p.code,
    'productName',p.name,'unit',p.base_unit,'warehouseId',w.id,'warehouseName',w.name,'lotNumber',l.lot_number,
    'quantity',v3.inventory_quantity_text(l.quantity),'expiresOn',l.expires_on,'daysLeft',l.expires_on-v_today,
    'expired',l.expires_on<v_today,'demandedToday',COALESCE(today.product_id IS NOT NULL,false))
    ORDER BY COALESCE(today.product_id IS NOT NULL,false) DESC,l.expires_on,lower(p.name),l.received_on,l.id),'[]'::jsonb)
  INTO v_use_first FROM v3.inventory_lots l JOIN v3.products p ON p.facility_id=l.facility_id AND p.id=l.product_id
  JOIN v3.inventory_warehouses w ON w.facility_id=l.facility_id AND w.id=l.warehouse_id
  LEFT JOIN LATERAL (
    SELECT DISTINCT d.product_id FROM v3.production_schedules s
    CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
    CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
    WHERE s.facility_id=p_facility_id AND s.production_date=v_today AND d.product_id=l.product_id AND d.resolved
  ) today ON true
  WHERE l.facility_id=p_facility_id AND l.quantity>0 AND l.expires_on IS NOT NULL
    AND l.expires_on<=v_today+v_soon_days;

  WITH demand AS (
    SELECT warehouse_id,product_id,min(product_code) product_code,min(product_name) product_name,
      CASE WHEN count(DISTINCT unit)=1 THEN min(unit) ELSE NULL END unit,sum(quantity) needed
    FROM (
      SELECT d.* FROM v3.production_schedules s
      CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
      CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
      WHERE s.facility_id=p_facility_id AND s.production_date=v_today
    ) today
    WHERE product_id IS NOT NULL AND warehouse_id IS NOT NULL AND resolved
    GROUP BY warehouse_id,product_id
  ), stock AS (
    SELECT b.warehouse_id,b.product_id,sum(b.quantity) quantity FROM v3.inventory_balances b
    WHERE b.facility_id=p_facility_id GROUP BY b.warehouse_id,b.product_id
  ), evaluated AS (
    SELECT d.*,COALESCE(onsite.quantity,0) onsite,GREATEST(COALESCE(total_stock.quantity,0)-COALESCE(onsite.quantity,0),0) offsite,
      GREATEST(d.needed-COALESCE(onsite.quantity,0),0) shortfall
    FROM demand d LEFT JOIN stock onsite ON onsite.warehouse_id=d.warehouse_id AND onsite.product_id=d.product_id
    LEFT JOIN (
      SELECT product_id,sum(quantity) quantity FROM stock GROUP BY product_id
    ) total_stock ON total_stock.product_id=d.product_id
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('warehouseId',e.warehouse_id,'warehouseName',w.name,
    'productId',e.product_id,'productCode',e.product_code,'productName',e.product_name,'unit',e.unit,
    'needed',v3.inventory_quantity_text(e.needed),'onSite',v3.inventory_quantity_text(e.onsite),
    'offSite',v3.inventory_quantity_text(e.offsite),'shortfall',v3.inventory_quantity_text(e.shortfall),
    'suggestedQuantity',v3.inventory_quantity_text(LEAST(e.shortfall,e.offsite)),
    'sources',COALESCE((SELECT jsonb_agg(jsonb_build_object('warehouseId',sw.id,'warehouseName',sw.name,
      'quantity',v3.inventory_quantity_text(sb.quantity)) ORDER BY lower(sw.name))
      FROM v3.inventory_balances sb JOIN v3.inventory_warehouses sw ON sw.facility_id=sb.facility_id AND sw.id=sb.warehouse_id
      WHERE sb.facility_id=p_facility_id AND sb.product_id=e.product_id AND sb.warehouse_id<>e.warehouse_id AND sb.quantity>0),'[]'::jsonb))
    ORDER BY lower(w.name),lower(e.product_name),e.product_code),'[]'::jsonb)
  INTO v_transfer FROM evaluated e JOIN v3.inventory_warehouses w ON w.facility_id=p_facility_id AND w.id=e.warehouse_id
  WHERE e.shortfall>0.000001 AND e.offsite>0.000001;

  WITH live AS (
    SELECT r.id,r.setup_snapshot,s.inputs,s.progress,
      GREATEST((r.setup_snapshot->>'targetCases')::numeric-COALESCE((s.progress->>'casesProduced')::numeric,0),0) press_left,
      NULLIF(s.inputs->>'casesPerSkid','')::numeric cps,
      NULLIF(s.inputs->>'autoTrackRatePerMinute','')::numeric ppm,
      NULLIF(r.setup_snapshot#>>'{dieSetup,lineSettings,pizzasPerCase}','')::numeric pizzas_per_case,
      NULLIF(r.setup_snapshot#>>'{dieSetup,lineSettings,freezerTime}','')::numeric freezer_minutes
    FROM v3.runs r JOIN v3.run_station_progress s ON s.facility_id=r.facility_id AND s.run_id=r.id AND s.station_key='line'
    WHERE r.facility_id=p_facility_id AND r.status='running'
  ), eligible AS (
    SELECT *,press_left/cps skids_left,press_left<=cps packaging_stage,
      (setup_snapshot->>'targetCases')::numeric<2*cps short_run,
      clock_timestamp()+make_interval(secs=>(press_left*pizzas_per_case/ppm*60)::double precision) press_stop_at
    FROM live WHERE cps>0 AND ppm>0 AND pizzas_per_case>0 AND freezer_minutes>=0
      AND press_left>0 AND press_left<=2*cps
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('runId',id,'runLabel',setup_snapshot->>'label',
    'pressCasesLeft',v3.inventory_quantity_text(press_left),'skidsLeft',round(skids_left,2),
    'packagingStage',packaging_stage,'shortRun',short_run,'pressStopAt',press_stop_at,
    'lineClearAt',press_stop_at+make_interval(mins=>freezer_minutes::integer,secs=>((freezer_minutes-floor(freezer_minutes))*60)::double precision),
    'nextRunLabels',COALESCE((SELECT jsonb_agg('Run ' || raw.ordinality || ' — ' || COALESCE(raw.value->>'productionSetupCode','Scheduled run') ORDER BY raw.ordinality)
      FROM (SELECT ps.plan FROM v3.production_schedules ps WHERE ps.facility_id=p_facility_id AND ps.production_date=v_today) today
      CROSS JOIN jsonb_array_elements(today.plan->'runs') WITH ORDINALITY raw(value,ordinality)
      LIMIT 2),'[]'::jsonb))
    ORDER BY press_stop_at,id),'[]'::jsonb)
  INTO v_switchovers FROM eligible;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('productId',p.id,'productCode',p.code,'productName',p.name,
    'unit',p.base_unit,'threshold',v3.inventory_quantity_text(rp.threshold)) ORDER BY lower(p.name),p.code),'[]'::jsonb)
  INTO v_reorder_points FROM v3.inventory_reorder_points rp JOIN v3.products p ON p.facility_id=rp.facility_id AND p.id=rp.product_id AND p.active
  WHERE rp.facility_id=p_facility_id;

  -- Slice 6: production-conversion coverage (v1 computeWarehouseCoverage port).
  -- Demand reuses scheduled_run_demand, which already emits one row per
  -- recipe ingredient line with quantity = station batch count x line
  -- quantity (rows whose batch count cannot be resolved come back
  -- unresolved with a NULL quantity and are skipped, exactly like v1's
  -- batches === null continue). Packaging-area rows never form coverage
  -- groups in v1 and are excluded. Per-line quantity is converted to
  -- production units with the product's confirmed factor; a line whose
  -- factor is unconfirmed flags hasUnconfirmed for its group but
  -- contributes no quantity, because v3 recipe lines carry base units and
  -- only a confirmed factor can express them in production units.
  WITH demand AS MATERIALIZED (
    SELECT d.* FROM v3.production_schedules s
    CROSS JOIN jsonb_array_elements(s.plan->'runs') WITH ORDINALITY raw(value,ordinality)
    CROSS JOIN LATERAL v3.scheduled_run_demand(p_facility_id,s.production_date,raw.value,raw.ordinality::integer) d
    WHERE s.facility_id=p_facility_id AND s.production_date=v_today AND d.area <> 'Packaging'
  ), resolved AS (
    SELECT
      d.product_id, lower(d.product_code) AS product_code, d.product_name, d.unit, d.quantity AS line_quantity,
      p.conversion_factor, p.production_ingredient_code,
      COALESCE(CASE WHEN p.production_ingredient_code IS NOT NULL
        THEN v3.resolve_ingredient_code(p_facility_id, p.production_ingredient_code)
        ELSE NULL END, p.production_ingredient_code, d.product_code) AS group_code,
      CASE WHEN p.production_ingredient_code IS NOT NULL THEN
        COALESCE((SELECT name FROM v3.setup_ingredient_records i
          WHERE i.facility_id=p_facility_id
            AND lower(i.code)=lower(COALESCE(v3.resolve_ingredient_code(p_facility_id,p.production_ingredient_code),
              p.production_ingredient_code))), p.name)
      ELSE p.name END AS group_name
    FROM demand d
    JOIN v3.products p ON p.facility_id=p_facility_id AND p.id=d.product_id
    WHERE d.resolved AND d.quantity IS NOT NULL
  ), grouped AS (
    SELECT group_code, min(group_name) AS group_name,
      CASE WHEN count(DISTINCT unit)=1 THEN min(unit) ELSE NULL END AS unit,
      sum(CASE WHEN conversion_factor IS NOT NULL THEN line_quantity * conversion_factor ELSE 0 END) AS needed
    FROM resolved GROUP BY group_code
  ), all_linked AS (
    SELECT COALESCE(v3.resolve_ingredient_code(p_facility_id, p.production_ingredient_code),
        p.production_ingredient_code) AS group_code, p.id AS product_id, p.conversion_factor
    FROM v3.products p
    WHERE p.facility_id=p_facility_id AND p.active AND p.production_ingredient_code IS NOT NULL
  ), group_products AS (
    SELECT group_code, product_id, conversion_factor FROM (
      SELECT group_code, product_id, conversion_factor FROM all_linked
      UNION
      SELECT r.product_code, r.product_id, r.conversion_factor FROM resolved r
      WHERE r.production_ingredient_code IS NULL
    ) members
    GROUP BY group_code, product_id, conversion_factor
  ), evaluated AS (
    SELECT g.*, COALESCE((SELECT count(*) FROM group_products gp WHERE gp.group_code=g.group_code),0) AS linked_product_count,
      COALESCE((SELECT bool_or(gp.conversion_factor IS NOT NULL) FROM group_products gp WHERE gp.group_code=g.group_code),false) AS has_confirmed,
      COALESCE((SELECT bool_or(gp.conversion_factor IS NULL) FROM group_products gp WHERE gp.group_code=g.group_code),false) AS has_unconfirmed,
      COALESCE((SELECT sum(COALESCE(o.quantity,0) * gp.conversion_factor) FROM group_products gp
        LEFT JOIN LATERAL (
          SELECT sum(b.quantity) AS quantity FROM v3.inventory_balances b
          JOIN v3.inventory_warehouses w ON w.facility_id=b.facility_id AND w.id=b.warehouse_id AND w.active AND w.is_production
          WHERE b.facility_id=p_facility_id AND b.product_id=gp.product_id
        ) o ON true
        WHERE gp.group_code=g.group_code AND gp.conversion_factor IS NOT NULL),0) AS covered
    FROM grouped g
  ), enriched AS (
    SELECT *, GREATEST(needed - covered, 0) AS shortfall FROM evaluated
  ), sources AS (
    SELECT gp.group_code, sw.id AS warehouse_id, sw.name AS warehouse_name,
      sum(sb.quantity * gp.conversion_factor) AS quantity
    FROM enriched e
    JOIN group_products gp ON gp.group_code=e.group_code AND gp.conversion_factor IS NOT NULL
    JOIN v3.inventory_balances sb ON sb.facility_id=p_facility_id AND sb.product_id=gp.product_id AND sb.quantity>0
    JOIN v3.inventory_warehouses sw ON sw.facility_id=sb.facility_id AND sw.id=sb.warehouse_id AND sw.active AND NOT sw.is_production
    WHERE e.shortfall>0.000001
    GROUP BY gp.group_code, sw.id, sw.name
  ), ranked_sources AS (
    SELECT *, sum(quantity) OVER (PARTITION BY group_code ORDER BY quantity DESC, lower(warehouse_name), warehouse_id
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_quantity
    FROM sources
  ), allocated AS (
    SELECT group_code, warehouse_id, warehouse_name,
      LEAST(quantity, GREATEST(shortfall - (running_quantity - quantity), 0)) AS allocated
    FROM ranked_sources JOIN enriched USING (group_code)
    WHERE running_quantity - quantity < shortfall
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'ingredientCode', group_code, 'ingredientName', group_name,
    'needed', v3.inventory_quantity_text(needed), 'unit', unit,
    'covered', v3.inventory_quantity_text(covered),
    'linkedProducts', linked_product_count,
    'hasUnconfirmed', has_unconfirmed,
    'status', CASE
      WHEN NOT has_confirmed THEN 'conversion'
      WHEN covered >= needed THEN 'covered'
      WHEN has_unconfirmed THEN 'conversion'
      ELSE 'short' END,
    'transferable', v3.inventory_quantity_text(COALESCE((SELECT sum(allocated) FROM allocated a WHERE a.group_code=e.group_code),0)),
    'transferSources', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'warehouseId', a.warehouse_id, 'warehouseName', a.warehouse_name,
        'quantity', v3.inventory_quantity_text(a.allocated)) ORDER BY a.allocated DESC, lower(a.warehouse_name))
      FROM allocated a WHERE a.group_code=e.group_code),'[]'::jsonb)
  ) ORDER BY lower(group_name), group_code),'[]'::jsonb)
  INTO v_coverage FROM enriched e;

  RETURN jsonb_build_object('factoryDate',v_today,'cycleCounts',v_cycle_counts,
    'freezerPull',jsonb_build_object('groups',v_groups),
    'settings',jsonb_build_object('expirySoonDays',v_soon_days,'revision',v_settings_revision,'reorderPoints',v_reorder_points),
    'reorder',v_reorder,'useFirst',v_use_first,
    'warehouseNeeds',jsonb_build_object('groups',COALESCE(v_needs,'[]'::jsonb),'warnings',COALESCE(v_warnings,'[]'::jsonb)),
    'transferGuidance',v_transfer,'switchovers',v_switchovers,'coverage',v_coverage);
END
$$;

REVOKE ALL ON FUNCTION v3.resolve_ingredient_code(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION v3.warehouse_guidance(uuid) FROM PUBLIC;

COMMIT;
