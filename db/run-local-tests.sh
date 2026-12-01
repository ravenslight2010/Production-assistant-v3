#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PG_BIN="$(dirname "$(command -v initdb)")"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/v3-run-control.XXXXXX")"
PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')"
DB_USER="$(id -un)"

cleanup() {
  "$PG_BIN/pg_ctl" -D "$TMP_DIR/data" -m immediate -w stop >/dev/null 2>&1 || true
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if [[ "$(id -u)" -eq 0 ]]; then
  echo "Run this check as a non-root user; initdb refuses root." >&2
  exit 1
fi

"$PG_BIN/initdb" \
  -D "$TMP_DIR/data" \
  -U "$DB_USER" \
  --no-locale \
  --encoding=UTF8 \
  --auth-local=trust \
  --auth-host=trust >/dev/null

if ! "$PG_BIN/pg_ctl" \
  -D "$TMP_DIR/data" \
  -o "-F -p $PORT -h 127.0.0.1 -k $TMP_DIR" \
  -l "$TMP_DIR/postgres.log" \
  -w start >/dev/null; then
  cat "$TMP_DIR/postgres.log" >&2
  exit 1
fi

"$PG_BIN/createdb" -h 127.0.0.1 -p "$PORT" -U "$DB_USER" v3_test
PSQL=(
  "$PG_BIN/psql" -X -q -A -t -v ON_ERROR_STOP=1
  -h 127.0.0.1 -p "$PORT" -U "$DB_USER" -d v3_test
)

"${PSQL[@]}" -f "$ROOT/db/0001-run-control.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0001-run-control.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0002-staff-auth.sql" >/dev/null

BOOTSTRAP_HASH='argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA=='
BOOTSTRAP_SQL="SELECT v3.bootstrap_first_manager('V3FirstManagerRace', '$BOOTSTRAP_HASH');"
"${PSQL[@]}" -c "$BOOTSTRAP_SQL" > "$TMP_DIR/bootstrap-race-1" &
BOOTSTRAP_PID_1=$!
"${PSQL[@]}" -c "$BOOTSTRAP_SQL" > "$TMP_DIR/bootstrap-race-2" &
BOOTSTRAP_PID_2=$!
wait "$BOOTSTRAP_PID_1"
wait "$BOOTSTRAP_PID_2"
BOOTSTRAP_RESULTS="$(cat "$TMP_DIR/bootstrap-race-1" "$TMP_DIR/bootstrap-race-2" | tr -d '[:space:]' | fold -w1 | sort | tr '\n' ' ')"
BOOTSTRAP_COUNT="$("${PSQL[@]}" -c "
  SELECT count(*)
  FROM v3.staff_accounts AS u
  JOIN v3.user_roles AS ur ON ur.user_id = u.id
  WHERE lower(u.username) = 'v3firstmanagerrace' AND ur.role_name = 'manager'
")"
if [[ "$BOOTSTRAP_RESULTS" != "f t " || "$BOOTSTRAP_COUNT" != "1" ]]; then
  echo "Concurrent first-manager bootstrap did not create exactly one manager: $BOOTSTRAP_RESULTS / $BOOTSTRAP_COUNT" >&2
  exit 1
fi
"${PSQL[@]}" -c "DELETE FROM v3.staff_accounts WHERE lower(username) = 'v3firstmanagerrace';" >/dev/null
if [[ "$("${PSQL[@]}" -c "SELECT v3.staff_bootstrap_open();")" != "f" ]]; then
  echo "First-manager setup reopened after its account was removed despite its completion marker." >&2
  exit 1
fi
"${PSQL[@]}" -c "DELETE FROM v3.staff_bootstrap_marker;" >/dev/null
if [[ "$("${PSQL[@]}" -c "SELECT v3.staff_bootstrap_open();")" != "t" ]]; then
  echo "The disposable database could not be returned to its clean bootstrap state." >&2
  exit 1
fi
"${PSQL[@]}" -f "$ROOT/db/0002-staff-auth.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0003-production-stations.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0003-production-stations.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0003-worker-leases.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0003-station-worker-pause.test.sql"
LEASE_RACE_SQL_A="
  SELECT COALESCE(v3.claim_worker_lease(
    'station-auto-track-race',
    '73000000-0000-4000-8000-000000000003',
    30
  )::text, 'none')
"
LEASE_RACE_SQL_B="
  SELECT COALESCE(v3.claim_worker_lease(
    'station-auto-track-race',
    '73000000-0000-4000-8000-000000000004',
    30
  )::text, 'none')
"
"${PSQL[@]}" -c "$LEASE_RACE_SQL_A" > "$TMP_DIR/lease-race-1" &
LEASE_RACE_PID_A=$!
"${PSQL[@]}" -c "$LEASE_RACE_SQL_B" > "$TMP_DIR/lease-race-2" &
LEASE_RACE_PID_B=$!
wait "$LEASE_RACE_PID_A"
wait "$LEASE_RACE_PID_B"
LEASE_RACE_RESULTS="$(cat "$TMP_DIR/lease-race-1" "$TMP_DIR/lease-race-2" | sort | tr '\n' ' ')"
if [[ "$LEASE_RACE_RESULTS" != "1 none " ]]; then
  echo "Competing station worker lease claims produced unexpected results: $LEASE_RACE_RESULTS" >&2
  exit 1
fi
"${PSQL[@]}" -c "
  SELECT v3.release_worker_lease(
    'station-auto-track-race',
    '73000000-0000-4000-8000-000000000003',
    1
  );
  SELECT v3.release_worker_lease(
    'station-auto-track-race',
    '73000000-0000-4000-8000-000000000004',
    1
  );
" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0004-import-inventory.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0004-import-inventory.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0005-dough-capacity-sources.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0005-dough-capacity-sources.test.sql"

"${PSQL[@]}" -c "
  CREATE ROLE v3 NOLOGIN;
  CREATE ROLE v3_api_test NOLOGIN;
  CREATE ROLE v3_api_login LOGIN;
  GRANT v3_api_test TO v3_api_login;
  GRANT USAGE ON SCHEMA v3 TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_planned_run(uuid, uuid, text, text, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_run(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_runs(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_run_products(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_workbook_source_links(uuid, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_run_lifecycle_command(
    uuid, uuid, uuid, text, text, text, bigint
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_station_command(
    uuid, uuid, uuid, text, text, bigint, text, text, jsonb, jsonb, text
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.claim_worker_lease(text, uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.heartbeat_worker_lease(text, uuid, bigint, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.release_worker_lease(text, uuid, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_due_station_auto_track(integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.find_staff_for_sign_in(text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.open_staff_session(uuid, text, text, timestamptz) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.resolve_staff_session(text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.revoke_staff_session(text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.staff_bootstrap_open() TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.bootstrap_first_manager(text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_staff_accounts(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_staff_roles(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_inventory_warehouses(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_inventory_products(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_inventory_stock(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_inventory_movements(uuid, uuid, integer, timestamptz, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_inventory_warehouse(uuid, uuid, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.stage_setup_import(uuid, uuid, text, text, text, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_setup_import(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.undo_setup_import(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_setup_imports(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_setup_import(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_inventory_movement(
    uuid, uuid, text, text, uuid, text, text, numeric, text
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.transfer_inventory(
    uuid, uuid, text, text, uuid, uuid, text, numeric, text
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.stage_opening_count(
    uuid, uuid, text, text, uuid, jsonb
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.review_opening_count(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_opening_count(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_opening_count(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_opening_counts(uuid, integer) TO v3_api_test;
" >/dev/null

API_WORKER_ACCESS="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT v3.claim_worker_lease(
    'station-auto-track-api-test',
    '20000000-0000-4000-8000-000000000009',
    30
  );
  SELECT v3.heartbeat_worker_lease(
    'station-auto-track-api-test',
    '20000000-0000-4000-8000-000000000009',
    1,
    30
  );
  SELECT count(*) >= 0 FROM v3.list_due_station_auto_track(10);
  SELECT v3.release_worker_lease(
    'station-auto-track-api-test',
    '20000000-0000-4000-8000-000000000009',
    1
  );
  RESET ROLE;
")"
if [[ "$API_WORKER_ACCESS" != $'1\nt\nt\nt' ]]; then
  echo "Restricted API role could not access station worker functions safely: $API_WORKER_ACCESS" >&2
  exit 1
fi

"${PSQL[@]}" -c "
  INSERT INTO v3.staff_accounts (id, username, password_hash, disabled)
  VALUES (
    '72000000-0000-4000-8000-000000000001',
    'V3ApiRoleCheck',
    'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==',
    false
  );
  INSERT INTO v3.user_roles (user_id, role_name)
  VALUES ('72000000-0000-4000-8000-000000000001', 'operator');
" >/dev/null

API_AUTH_LOOKUP="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT staff_id::text || '|' || disabled
    FROM v3.find_staff_for_sign_in('v3apirolecheck');
  RESET ROLE;
")"
if [[ "$API_AUTH_LOOKUP" != "72000000-0000-4000-8000-000000000001|false" ]]; then
  echo "Restricted API role could not perform V3 sign-in lookup: $API_AUTH_LOOKUP" >&2
  exit 1
fi

API_AUTH_SESSION="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT v3.open_staff_session(
    '72000000-0000-4000-8000-000000000001',
    repeat('a', 64),
    repeat('b', 64),
    clock_timestamp() + interval '1 day'
  );
  SELECT actor_id::text || '|' || role_name || '|' ||
         (csrf_hash = repeat('b', 64))
    FROM v3.resolve_staff_session(repeat('a', 64));
  SELECT v3.revoke_staff_session(repeat('a', 64));
  RESET ROLE;
")"
if [[ "$API_AUTH_SESSION" != $'t\n72000000-0000-4000-8000-000000000001|operator|true\nt' ]]; then
  echo "Restricted API role could not open, resolve, and revoke a V3 session: $API_AUTH_SESSION" >&2
  exit 1
fi
"${PSQL[@]}" -c "
  DELETE FROM v3.staff_accounts
  WHERE id = '72000000-0000-4000-8000-000000000001';
" >/dev/null
if [[ "$("${PSQL[@]}" -c "SELECT v3.staff_bootstrap_open();")" != "t" ]]; then
  echo "The HTTP integration fixture did not return the V3 database to its clean bootstrap state." >&2
  exit 1
fi

"${PSQL[@]}" -c "
  WITH test_time AS (
    SELECT clock_timestamp() - interval '1 minute' AS created_at
  )
  INSERT INTO v3.runs (
    facility_id, id, status, created_at, updated_at, setup_snapshot
  )
  SELECT
    '20000000-0000-4000-8000-000000000001'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    'planned', created_at, created_at, '{}'::jsonb
  FROM test_time
  UNION ALL
  SELECT
    '20000000-0000-4000-8000-000000000003'::uuid,
    '20000000-0000-4000-8000-000000000004'::uuid,
    'planned', created_at, created_at, '{}'::jsonb
  FROM test_time
  UNION ALL
  SELECT
    '30000000-0000-4000-8000-000000000001'::uuid,
    '30000000-0000-4000-8000-000000000002'::uuid,
    'planned', created_at, created_at, '{}'::jsonb
  FROM test_time
" >/dev/null

"${PSQL[@]}" -c "
  INSERT INTO v3.products (facility_id, code, name, base_unit, active)
  VALUES
    ('40000000-0000-4000-8000-000000000001', 'TEST-RUN', 'Test Run Product', 'case', true),
    ('60000000-0000-4000-8000-000000000001', 'TEST-RACE', 'Test Race Product', 'case', true);
" >/dev/null

API_ROLE_RESULT="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT (result->>'outcome') || '|' || (result->>'replayed') || '|' ||
         (result->'run'->>'revision')
  FROM (
    SELECT v3.apply_run_lifecycle_command(
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003',
      'api-role-start', repeat('d', 64), 'start', 0
    ) AS result
  ) AS command_result;
  RESET ROLE;
")"
if [[ "$API_ROLE_RESULT" != "accepted|false|1" ]]; then
  echo "Restricted API role could not use the command boundary: $API_ROLE_RESULT" >&2
  exit 1
fi

CREATE_RESULT="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT
    (result->>'outcome') || '|' ||
    (result->>'replayed') || '|' ||
    (result->'run'->>'status') || '|' ||
    (result->'run'->>'revision') || '|' ||
    CASE WHEN (result->'run'->>'createdAt') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
      THEN 'canonical-time' ELSE 'invalid-time' END
  FROM (
    SELECT v3.create_planned_run(
      '40000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000002',
      'create-run-once', repeat('e', 64),
       '{\"label\":\"V3 run\",\"targetCases\":7,\"productCode\":\"TEST-RUN\"}'::jsonb
    ) AS result
  ) AS created;
  RESET ROLE;
")"
if [[ "$CREATE_RESULT" != "created|false|planned|0|canonical-time" ]]; then
  echo "Restricted API role could not create a canonical planned run: $CREATE_RESULT" >&2
  exit 1
fi

REPLAY_RESULT="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT
    (result->>'outcome') || '|' ||
    (result->>'replayed') || '|' ||
    (result->'run'->>'id')
  FROM (
    SELECT v3.create_planned_run(
      '40000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000002',
      'create-run-once', repeat('e', 64),
       '{\"label\":\"V3 run\",\"targetCases\":7,\"productCode\":\"TEST-RUN\"}'::jsonb
    ) AS result
  ) AS replayed;
  RESET ROLE;
" )"
IFS='|' read -r REPLAY_OUTCOME REPLAYED CREATED_RUN_ID <<< "$REPLAY_RESULT"
if [[ "$REPLAY_OUTCOME" != "created" || "$REPLAYED" != "true" ]]; then
  echo "Run creation retry did not return the original result: $REPLAY_RESULT" >&2
  exit 1
fi
if [[ ! "$CREATED_RUN_ID" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$ ]]; then
  echo "Run creation returned an invalid server-generated run ID: $CREATED_RUN_ID" >&2
  exit 1
fi

READ_RESULT="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT
    (v3.get_run(
      '40000000-0000-4000-8000-000000000001',
      '$CREATED_RUN_ID'
    )->>'status')
    || '|' ||
    jsonb_array_length(v3.list_runs('40000000-0000-4000-8000-000000000001', 100))
    || '|' ||
    CASE WHEN v3.get_run(
      '40000000-0000-4000-8000-000000000009',
      '$CREATED_RUN_ID'
    ) IS NULL THEN 'facility-fenced' ELSE 'facility-leak' END;
  RESET ROLE;
")"
if [[ "$READ_RESULT" != "planned|1|facility-fenced" ]]; then
  echo "Facility-scoped run reads returned an unexpected result: $READ_RESULT" >&2
  exit 1
fi

CREATE_RACE_SQL="
  SELECT
    (result->>'outcome') || '|' ||
    (result->>'replayed') || '|' ||
    (result->'run'->>'id')
  FROM (
    SELECT v3.create_planned_run(
      '60000000-0000-4000-8000-000000000001',
      '60000000-0000-4000-8000-000000000002',
      '60000000-0000-4000-8000-000000000003',
      repeat('f', 64),
       '{\"label\":\"Concurrent create\",\"targetCases\":12,\"productCode\":\"TEST-RACE\"}'::jsonb
    ) AS result
  ) AS created
"

"${PSQL[@]}" -c "$CREATE_RACE_SQL" > "$TMP_DIR/create-race-1" &
CREATE_PID_1=$!
"${PSQL[@]}" -c "$CREATE_RACE_SQL" > "$TMP_DIR/create-race-2" &
CREATE_PID_2=$!
wait "$CREATE_PID_1"
wait "$CREATE_PID_2"

CREATE_RACE_RESULTS="$(cat "$TMP_DIR/create-race-1" "$TMP_DIR/create-race-2" | sort)"
CREATE_RACE_FLAGS="$(printf '%s\n' "$CREATE_RACE_RESULTS" | cut -d'|' -f2 | sort | tr '\n' ' ')"
CREATE_RACE_ID_COUNT="$(printf '%s\n' "$CREATE_RACE_RESULTS" | cut -d'|' -f3 | sort -u | wc -l | tr -d ' ')"
if [[ "$CREATE_RACE_FLAGS" != "false true " || "$CREATE_RACE_ID_COUNT" != "1" ]]; then
  echo "Concurrent run creation did not converge on one idempotent result: $CREATE_RACE_RESULTS" >&2
  exit 1
fi

CREATE_RACE_STATE="$("${PSQL[@]}" -c "
  SELECT
    (SELECT count(*) FROM v3.runs
      WHERE facility_id = '60000000-0000-4000-8000-000000000001')
    || '|' ||
    (SELECT count(*) FROM v3.run_events
      WHERE facility_id = '60000000-0000-4000-8000-000000000001')
    || '|' ||
    (SELECT count(*) FROM v3.outbox_events
      WHERE facility_id = '60000000-0000-4000-8000-000000000001')
    || '|' ||
    (SELECT count(*) FROM v3.command_receipts
      WHERE facility_id = '60000000-0000-4000-8000-000000000001'
        AND command_id = '60000000-0000-4000-8000-000000000003')
")"
if [[ "$CREATE_RACE_STATE" != "1|1|1|1" ]]; then
  echo "Concurrent run creation produced duplicate persisted effects: $CREATE_RACE_STATE" >&2
  exit 1
fi

assert_no_direct_table_access() {
  local table="$1"
  if "${PSQL[@]}" -c "SET ROLE v3_api_test; SELECT count(*) FROM $table;" \
    > /dev/null 2> "$TMP_DIR/direct-table-access.log"; then
    echo "API role unexpectedly has direct access to $table" >&2
    exit 1
  fi
  if ! grep -q "permission denied" "$TMP_DIR/direct-table-access.log"; then
    cat "$TMP_DIR/direct-table-access.log" >&2
    echo "Direct access to $table failed for an unexpected reason" >&2
    exit 1
  fi
}
assert_no_direct_sequence_access() {
  local sequence="$1"
  if "${PSQL[@]}" -c "SET ROLE v3_api_test; SELECT nextval('$sequence'::regclass);" \
    > /dev/null 2> "$TMP_DIR/direct-sequence-access.log"; then
    echo "API role unexpectedly has direct access to $sequence" >&2
    exit 1
  fi
  if ! grep -q "permission denied" "$TMP_DIR/direct-sequence-access.log"; then
    cat "$TMP_DIR/direct-sequence-access.log" >&2
    echo "Direct access to $sequence failed for an unexpected reason" >&2
    exit 1
  fi
}
assert_no_direct_table_access "v3.runs"
assert_no_direct_table_access "v3.staff_accounts"
assert_no_direct_table_access "v3.staff_sessions"
assert_no_direct_table_access "v3.staff_bootstrap_marker"
assert_no_direct_table_access "v3.user_roles"
assert_no_direct_table_access "v3.roles"
assert_no_direct_table_access "v3.facility_scope"
assert_no_direct_table_access "v3.products"
assert_no_direct_table_access "v3.master_records"
assert_no_direct_table_access "v3.setup_imports"
assert_no_direct_table_access "v3.inventory_warehouses"
assert_no_direct_table_access "v3.inventory_balances"
assert_no_direct_table_access "v3.inventory_movements"
assert_no_direct_table_access "v3.opening_counts"

SAME_COMMAND_SQL="
  SELECT (result->>'outcome') || '|' || (result->>'replayed') || '|' ||
         (result->'run'->>'revision')
  FROM (
    SELECT v3.apply_run_lifecycle_command(
      '20000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000005',
      'same-key', repeat('a', 64), 'start', 0
    ) AS result
  ) AS command_result
"

"${PSQL[@]}" -c "$SAME_COMMAND_SQL" > "$TMP_DIR/same-key-1" &
SAME_PID_1=$!
"${PSQL[@]}" -c "$SAME_COMMAND_SQL" > "$TMP_DIR/same-key-2" &
SAME_PID_2=$!
wait "$SAME_PID_1"
wait "$SAME_PID_2"

SAME_RESULTS="$(cat "$TMP_DIR/same-key-1" "$TMP_DIR/same-key-2" | sort | tr '\n' ' ')"
if [[ "$SAME_RESULTS" != "accepted|false|1 accepted|true|1 " ]]; then
  echo "Same-key retry race produced unexpected results: $SAME_RESULTS" >&2
  exit 1
fi

START_A_SQL="
  SELECT result->>'outcome'
  FROM (
    SELECT v3.apply_run_lifecycle_command(
      '20000000-0000-4000-8000-000000000003',
      '20000000-0000-4000-8000-000000000004',
      '20000000-0000-4000-8000-000000000005',
      'start-a', repeat('b', 64), 'start', 0
    ) AS result
  ) AS command_result
"
START_B_SQL="
  SELECT result->>'outcome'
  FROM (
    SELECT v3.apply_run_lifecycle_command(
      '20000000-0000-4000-8000-000000000003',
      '20000000-0000-4000-8000-000000000004',
      '20000000-0000-4000-8000-000000000006',
      'start-b', repeat('c', 64), 'start', 0
    ) AS result
  ) AS command_result
"

"${PSQL[@]}" -c "$START_A_SQL" > "$TMP_DIR/conflict-1" &
CONFLICT_PID_1=$!
"${PSQL[@]}" -c "$START_B_SQL" > "$TMP_DIR/conflict-2" &
CONFLICT_PID_2=$!
wait "$CONFLICT_PID_1"
wait "$CONFLICT_PID_2"

CONFLICT_RESULTS="$(cat "$TMP_DIR/conflict-1" "$TMP_DIR/conflict-2" | sort | tr '\n' ' ')"
if [[ "$CONFLICT_RESULTS" != "accepted conflict " ]]; then
  echo "Competing revision race produced unexpected results: $CONFLICT_RESULTS" >&2
  exit 1
fi

STATION_RUN_ID="50000000-0000-4000-8000-000000000002"
"${PSQL[@]}" -c "
  WITH test_time AS (SELECT clock_timestamp() AS at)
  INSERT INTO v3.runs (
    facility_id, id, status, created_at, updated_at, started_at, setup_snapshot
  )
  SELECT
    '50000000-0000-4000-8000-000000000001'::uuid,
    '$STATION_RUN_ID'::uuid,
    'running', at, at, at,
    '{\"label\":\"Concurrent station test\",\"targetCases\":10}'::jsonb
  FROM test_time
" >/dev/null

STATION_COMMAND_A_SQL="
  SET ROLE v3_api_test;
  SELECT (result->>'outcome') || '|' ||
         COALESCE(result->'run'->>'revision', result->'currentRun'->>'revision')
  FROM (
    SELECT v3.apply_station_command(
      '50000000-0000-4000-8000-000000000001',
      '$STATION_RUN_ID',
      '20000000-0000-4000-8000-000000000005',
      'station-concurrent-a', repeat('f', 64), 0,
      'line', 'manual', '{}'::jsonb, '{\"casesProduced\":1}'::jsonb,
      'casesProduced'
    ) AS result
  ) AS command_result;
  RESET ROLE;
"
STATION_COMMAND_B_SQL="
  SET ROLE v3_api_test;
  SELECT (result->>'outcome') || '|' ||
         COALESCE(result->'run'->>'revision', result->'currentRun'->>'revision')
  FROM (
    SELECT v3.apply_station_command(
      '50000000-0000-4000-8000-000000000001',
      '$STATION_RUN_ID',
      '20000000-0000-4000-8000-000000000006',
      'station-concurrent-b', repeat('e', 64), 0,
      'line', 'manual', '{}'::jsonb, '{\"casesProduced\":2}'::jsonb,
      'casesProduced'
    ) AS result
  ) AS command_result;
  RESET ROLE;
"
"${PSQL[@]}" -c "$STATION_COMMAND_A_SQL" > "$TMP_DIR/station-concurrent-1" &
STATION_PID_1=$!
"${PSQL[@]}" -c "$STATION_COMMAND_B_SQL" > "$TMP_DIR/station-concurrent-2" &
STATION_PID_2=$!
wait "$STATION_PID_1"
wait "$STATION_PID_2"
STATION_CONFLICT_RESULTS="$(cat "$TMP_DIR/station-concurrent-1" "$TMP_DIR/station-concurrent-2" | sort | tr '\n' ' ')"
if [[ "$STATION_CONFLICT_RESULTS" != "accepted|1 conflict|1 " ]]; then
  echo "Concurrent station revision race produced unexpected results: $STATION_CONFLICT_RESULTS" >&2
  exit 1
fi
STATION_FINAL_STATE="$("${PSQL[@]}" -c "
  SELECT revision || '|' ||
    (SELECT count(*) FROM v3.run_events WHERE run_id = '$STATION_RUN_ID') || '|' ||
    (SELECT count(*) FROM v3.command_receipts
      WHERE command_id IN ('station-concurrent-a', 'station-concurrent-b')) || '|' ||
    (SELECT progress->>'casesProduced' FROM v3.run_station_progress
      WHERE run_id = '$STATION_RUN_ID' AND station_key = 'line')
  FROM v3.runs WHERE id = '$STATION_RUN_ID'
")"
if [[ "$STATION_FINAL_STATE" != "1|1|1|1" && "$STATION_FINAL_STATE" != "1|1|1|2" ]]; then
  echo "Concurrent station race left unexpected canonical state: $STATION_FINAL_STATE" >&2
  exit 1
fi

FINAL_STATE="$("${PSQL[@]}" -c "
  SELECT
    (SELECT status || '|' || revision FROM v3.runs
      WHERE id = '20000000-0000-4000-8000-000000000002')
    || '|' ||
    (SELECT count(*) FROM v3.run_events
      WHERE run_id = '20000000-0000-4000-8000-000000000002')
    || '|' ||
    (SELECT count(*) FROM v3.command_receipts WHERE command_id = 'same-key')
    || '|' ||
    (SELECT status || '|' || revision FROM v3.runs
      WHERE id = '20000000-0000-4000-8000-000000000004')
    || '|' ||
    (SELECT count(*) FROM v3.run_events
      WHERE run_id = '20000000-0000-4000-8000-000000000004')
")"

if [[ "$FINAL_STATE" != "running|1|1|1|running|1|1" ]]; then
  echo "Race checks left unexpected database state: $FINAL_STATE" >&2
  exit 1
fi

RACE_IDS="$("${PSQL[@]}" <<'SQL'
SELECT facility_id AS race_facility FROM v3.facility_scope WHERE singleton \gset
SELECT (v3.stage_setup_import(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  'stock-race-product',
  repeat('6', 64),
  'products',
  '[{"code":"RACE","name":"Race Product","unit":"each"}]'::jsonb
)->>'importId') AS race_import \gset
SELECT v3.apply_setup_import(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  :'race_import'::uuid
) AS applied \gset
SELECT (v3.create_inventory_warehouse(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  'stock-race-warehouse',
  repeat('7', 64),
  'Race warehouse'
)->'warehouse'->>'id') AS race_warehouse \gset
SELECT (v3.stage_opening_count(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  'stock-race-opening',
  repeat('8', 64),
  :'race_warehouse'::uuid,
  (
    SELECT jsonb_agg(jsonb_build_object(
      'productCode', code,
      'quantity', CASE WHEN code = 'RACE' THEN '1' ELSE '0' END
    ))
    FROM v3.products
    WHERE facility_id = :'race_facility'::uuid AND active
  )
)->>'countId') AS race_count \gset
SELECT v3.review_opening_count(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  :'race_count'::uuid
) AS reviewed \gset
SELECT v3.apply_opening_count(
  :'race_facility'::uuid,
  '99000000-0000-4000-8000-000000000002',
  :'race_count'::uuid
) AS applied \gset
\echo :race_facility|:race_warehouse
SQL
)"
IFS='|' read -r RACE_FACILITY RACE_WAREHOUSE <<< "$RACE_IDS"
RACE_ACTOR="99000000-0000-4000-8000-000000000002"
RACE_COMMAND_A="
  SELECT v3.record_inventory_movement(
    '$RACE_FACILITY', '$RACE_ACTOR', 'stock-race-adjust-a', repeat('9', 64),
    '$RACE_WAREHOUSE', 'RACE', 'adjustment', 1, 'Concurrent correction A'
  )"
RACE_COMMAND_B="
  SELECT v3.record_inventory_movement(
    '$RACE_FACILITY', '$RACE_ACTOR', 'stock-race-adjust-b', repeat('a', 64),
    '$RACE_WAREHOUSE', 'RACE', 'adjustment', 1, 'Concurrent correction B'
  )"
"${PSQL[@]}" -c "$RACE_COMMAND_A" > "$TMP_DIR/stock-race-a" &
STOCK_RACE_PID_A=$!
"${PSQL[@]}" -c "$RACE_COMMAND_B" > "$TMP_DIR/stock-race-b" &
STOCK_RACE_PID_B=$!
wait "$STOCK_RACE_PID_A"
wait "$STOCK_RACE_PID_B"
STOCK_RACE_STATE="$("${PSQL[@]}" -c "
  SELECT b.quantity::text || '|' || count(m.id)
  FROM v3.inventory_balances b
  JOIN v3.inventory_movements m
    ON m.facility_id = b.facility_id
   AND m.warehouse_id = b.warehouse_id
   AND m.product_id = b.product_id
  WHERE b.facility_id = '$RACE_FACILITY'
    AND b.warehouse_id = '$RACE_WAREHOUSE'
  GROUP BY b.quantity
")"
if [[ "$STOCK_RACE_STATE" != "3.000000|3" ]]; then
  echo "Concurrent inventory adjustments did not serialize correctly: $STOCK_RACE_STATE" >&2
  exit 1
fi

"${PSQL[@]}" -f "$ROOT/db/0006-run-inventory-linkage.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.set_production_warehouse(uuid, uuid, text, text, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.complete_run_with_inventory(uuid, uuid, uuid, text, text, text, bigint) TO v3_api_test;
" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0007-approved-setup-catalogs.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0008-reviewed-die-defaults.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.stage_setup_catalog_import(uuid, uuid, text, text, text, jsonb, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_setup_catalog_import(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.undo_setup_catalog_import(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_setup_catalog_imports(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_setup_catalog_import(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_die_defaults(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_die_default_events(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_die_default(uuid, uuid, text, text, text, bigint, jsonb, boolean) TO v3_api_test;
" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0008-production-rule-enforcement.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0009-production-schedules.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0010-inventory-lots.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0011-cycle-counts-freezer-pull.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0012-freezer-surplus.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0013-warehouse-operations.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0014-setup-catalog-editors.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0015-setup-management.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0016-planning-readiness-run-to-time.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0017-run-operations.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0018-temporary-substitutions.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0019-operational-mix-plan.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0020-account-lifecycle.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0021-source-workbook-parser-v2.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0022-combined-setup-review.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0023-schedule-import-history.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0024-qc-evidence-foundation.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0025-active-runs-and-auto-track-debounce.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0025-active-runs-and-auto-track-debounce.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0026-qc-run-verification.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0027-api-runtime-function-grants.sql" >/dev/null
# Safe to re-run; the grant backfill and default privileges are idempotent.
"${PSQL[@]}" -f "$ROOT/db/0027-api-runtime-function-grants.sql" >/dev/null
# Slice: run line-timing command. Safe to re-run (idempotent function replace).
"${PSQL[@]}" -f "$ROOT/db/0028-run-line-timing-command.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.apply_line_timing_command(uuid, uuid, uuid, text, text, bigint, jsonb) TO v3_api_test;
" >/dev/null
# Slice: fill-missing learned values. Safe to re-run (IF NOT EXISTS + function replace).
"${PSQL[@]}" -f "$ROOT/db/0029-fill-missing-learned-values.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.list_fill_missing_values(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_fill_missing_values(uuid, uuid, jsonb) TO v3_api_test;
" >/dev/null
# Slice: run outcome capture. Safe to re-run (idempotent function replace).
"${PSQL[@]}" -f "$ROOT/db/0030-run-outcome-command.sql" >/dev/null
# Recurring-import staging: unchanged re-upload skip + duplicate-row merge.
# Safe to re-run (idempotent function replace).
"${PSQL[@]}" -f "$ROOT/db/0031-recurring-import-staging.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.apply_run_outcome_command(uuid, uuid, uuid, text, text, bigint, integer, numeric) TO v3_api_test;
" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0032-qc-advisory-references.sql" >/dev/null
# Slice 2-3 migrations and transaction tests are both safe to re-run.
"${PSQL[@]}" -f "$ROOT/db/0026-qc-run-verification.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0032-qc-advisory-references.sql" >/dev/null
# Previous schedule boundary: schema 0032 state and an unresolved command
# receipt must survive the 0033 upgrade and repeated migration.
"${PSQL[@]}" -c "
  INSERT INTO v3.production_schedules (
    facility_id, production_date, revision, plan, time_zone, updated_by, updated_at
  )
  SELECT facility_id, DATE '2035-01-05', 4,
    '{\"productionStartTime\":\"05:45\",\"runs\":[],\"breaks\":[{\"slot\":1,\"enabled\":true,\"runId\":null},{\"slot\":2,\"enabled\":false,\"runId\":null},{\"slot\":3,\"enabled\":false,\"runId\":null}]}'::jsonb,
    'America/Chicago', '89000000-0000-4000-8000-000000000001',
    TIMESTAMPTZ '2026-01-02T03:04:05Z'
  FROM v3.facility_scope WHERE singleton;
  INSERT INTO v3.production_schedule_receipts (
    facility_id, actor_id, request_id, request_hash, response, created_at
  )
  SELECT facility_id, '89000000-0000-4000-8000-000000000001',
    'schema-0032-reconnect', repeat('a', 64), '{\"outcome\":\"accepted\"}'::jsonb,
    TIMESTAMPTZ '2026-01-02T03:04:05Z'
  FROM v3.facility_scope WHERE singleton;
" >/dev/null
# Schedule QA + reorder: catalog allergen/die exposure + display reorder command.
# Safe to re-run (idempotent function replace).
"${PSQL[@]}" -f "$ROOT/db/0033-schedule-qa-and-reorder.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0033-schedule-qa-and-reorder.sql" >/dev/null
# Apply the 0034 planning boundary. Stateful replay rehearsal runs beside
# its transaction tests so its enabled manager cannot affect older fixtures.
"${PSQL[@]}" -f "$ROOT/db/0034-qc-upcoming-planning.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.apply_production_schedule_command(uuid, uuid, date, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_schedule_run_templates(uuid) TO v3_api_test;
" >/dev/null
# Slice 6: production-conversion coverage (v1 computeWarehouseCoverage port).
"${PSQL[@]}" -f "$ROOT/db/0035-production-conversion-coverage.sql" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.resolve_ingredient_code(uuid, text) TO v3_api_test;
" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.list_active_runs(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.run_list_version(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_runs_with_version(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_active_runs_with_version(uuid, integer) TO v3_api_test;
" >/dev/null
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.list_staff_accounts(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_staff_roles(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_staff_account(uuid, text, text, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.update_staff_account(uuid, uuid, boolean, text, bigint, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_staff_invitation(uuid, text, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_staff_invitations(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.revoke_staff_invitation(uuid, uuid, bigint, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.accept_staff_invitation(text, text, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.request_password_reset(text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_password_reset_requests(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.approve_password_reset(uuid, uuid, bigint, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.decline_password_reset(uuid, uuid, bigint, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.reissue_password_reset_code(uuid, uuid, bigint, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.complete_password_reset(text, text, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.change_own_password(uuid, text, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.revoke_staff_sessions(uuid, uuid, bigint, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_planned_run(uuid, uuid, text, text, date, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_mix_plan(uuid, date) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_mix_recipes(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_mix_surplus(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_mix_recipe_command(uuid, uuid, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_mix_plan_command(uuid, uuid, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_mix_surplus_command(uuid, uuid, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_substitution_overlay(uuid, date) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_substitution_products(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_substitution_command(uuid, uuid, date, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_run_to_time_command(uuid, uuid, uuid, text, text, time, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_setup_catalog_records(uuid, text, integer, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.stage_setup_catalog_edit(uuid, uuid, text, text, text, jsonb, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_setup_master_records(uuid, text, integer, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.stage_setup_master_edit(uuid, uuid, text, text, text, jsonb, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_setup_catalog_import(uuid, uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_setup_catalog_import(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.create_combined_setup_review(uuid, uuid, text, text, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_combined_setup_review(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_combined_setup_reviews(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_schedule_import(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_schedule_imports(uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.stage_schedule_import(uuid, uuid, uuid, text, text, jsonb, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_schedule_import(uuid, uuid, uuid, date, text, text, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.undo_schedule_import(uuid, uuid, uuid, date, text, text, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.warehouse_guidance(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.mark_cycle_counted(uuid, uuid, text, text, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_cycle_count_schedule(uuid, uuid, text, text, text, integer, boolean, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_freezer_surplus(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.confirm_freezer_surplus(uuid, uuid, text, text, uuid, integer) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.allocate_freezer_surplus(uuid, uuid, text, text, uuid, date, uuid, integer, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.adjust_freezer_surplus(uuid, uuid, text, text, uuid, text, integer, text, bigint, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_warehouse_guidance_settings(uuid, uuid, text, text, integer, jsonb, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_run_operation_command(uuid, uuid, uuid, text, text, text, jsonb, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_stop_reason_settings(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_stop_reason_settings(uuid, uuid, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_qc_run_dashboard(uuid, uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_qc_targets(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_lot(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_weight_check(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_brix_check(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_component_check(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_allergen_review(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_cleaning(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.verify_qc_cleaning(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.sign_off_qc_run(uuid, text, text, uuid, bigint) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.save_qc_target(uuid, text, text, text, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_qc_references(uuid, jsonb, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.publish_qc_reference(uuid, text, text, uuid, bigint, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.set_qc_reference_status(uuid, text, text, uuid, bigint, text) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_label_check(uuid, text, text, uuid, jsonb) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.record_qc_date_code_check(uuid, text, text, uuid, jsonb) TO v3_api_test;
" >/dev/null
for table in v3.cycle_count_schedules v3.cycle_count_confirmations v3.inventory_lots v3.inventory_lot_movements v3.freezer_surplus_lots v3.freezer_surplus_confirmations v3.freezer_surplus_allocations v3.freezer_surplus_events v3.warehouse_guidance_settings v3.inventory_reorder_points v3.run_stoppages v3.facility_stop_reason_settings v3.facility_operation_events v3.substitution_overlays v3.substitution_rules v3.substitution_rule_history v3.completed_run_substitutions v3.mix_recipes v3.mix_recipe_components v3.mix_recipe_history v3.mix_plan_days v3.mix_plan_amounts v3.mix_finalizations v3.mix_surplus_state v3.mix_surplus_lots v3.mix_surplus_allocations v3.mix_surplus_history; do
  assert_no_direct_table_access "$table"
done
assert_no_direct_table_access "v3.staff_invitations"
assert_no_direct_table_access "v3.password_reset_requests"
assert_no_direct_table_access "v3.account_audit_events"
assert_no_direct_table_access "v3.account_command_receipts"
"${PSQL[@]}" -c "
  GRANT EXECUTE ON FUNCTION v3.record_inventory_movement(
    uuid, uuid, text, text, uuid, text, text, numeric, text, text, date, date
  ) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.schedule_default_start_time(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.get_production_schedule(uuid, date) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.list_schedule_run_templates(uuid) TO v3_api_test;
  GRANT EXECUTE ON FUNCTION v3.apply_production_schedule_command(uuid, uuid, date, text, text, bigint, jsonb) TO v3_api_test;
" >/dev/null
assert_no_direct_table_access "v3.run_inventory_consumptions"
assert_no_direct_table_access "v3.inventory_movements"
assert_no_direct_table_access "v3.setup_catalog_imports"
assert_no_direct_table_access "v3.combined_setup_reviews"
assert_no_direct_table_access "v3.combined_setup_review_imports"
assert_no_direct_table_access "v3.schedule_imports"
assert_no_direct_table_access "v3.schedule_import_dates"
assert_no_direct_table_access "v3.schedule_import_action_receipts"
assert_no_direct_table_access "v3.qc_records"
assert_no_direct_table_access "v3.qc_command_receipts"
assert_no_direct_table_access "v3.qc_audit_events"
assert_no_direct_table_access "v3.qc_targets"
assert_no_direct_table_access "v3.qc_outbox_events"
assert_no_direct_table_access "v3.qc_run_signoffs"
assert_no_direct_table_access "v3.qc_references"
assert_no_direct_table_access "v3.qc_reference_versions"
assert_no_direct_sequence_access "v3.qc_records_sequence_seq"
assert_no_direct_sequence_access "v3.qc_run_signoffs_sequence_seq"
assert_no_direct_table_access "v3.setup_ingredient_records"
assert_no_direct_table_access "v3.setup_mix_records"
assert_no_direct_table_access "v3.setup_mix_component_links"
assert_no_direct_table_access "v3.setup_die_type_records"
assert_no_direct_table_access "v3.setup_die_default_records"
assert_no_direct_table_access "v3.setup_production_rule_records"
assert_no_direct_table_access "v3.setup_freezer_pull_records"
assert_no_direct_table_access "v3.setup_run_template_records"
assert_no_direct_table_access "v3.setup_manager_list_records"
assert_no_direct_table_access "v3.setup_alias_records"
assert_no_direct_table_access "v3.die_default_settings"
assert_no_direct_table_access "v3.die_default_events"
assert_no_direct_table_access "v3.production_schedules"
assert_no_direct_table_access "v3.production_schedule_receipts"
assert_no_direct_table_access "v3.inventory_lots"
assert_no_direct_table_access "v3.inventory_lot_movements"
INVENTORY_COMPLETION_PRIVILEGES="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT has_function_privilege(current_user,
    'v3.set_production_warehouse(uuid,uuid,text,text,uuid)', 'EXECUTE')
    AND has_function_privilege(current_user,
    'v3.complete_run_with_inventory(uuid,uuid,uuid,text,text,text,bigint)', 'EXECUTE')
    AND has_function_privilege(current_user,
    'v3.apply_run_to_time_command(uuid,uuid,uuid,text,text,time,bigint)', 'EXECUTE');
  RESET ROLE;
")"
if [[ "$INVENTORY_COMPLETION_PRIVILEGES" != "t" ]]; then
  echo "Restricted API role lacks the intended inventory/run command access." >&2
  exit 1
fi
"${PSQL[@]}" -f "$ROOT/db/0007-approved-setup-catalogs.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0008-production-rule-enforcement.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0009-production-schedules.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0010-inventory-lots.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0011-cycle-counts-freezer-pull.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0012-freezer-surplus.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0013-warehouse-operations.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0014-setup-catalog-editors.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0015-setup-management.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0016-planning-readiness-run-to-time.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0017-run-operations.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0018-temporary-substitutions.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0019-operational-mix-plan.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0020-account-lifecycle.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0021-source-workbook-parser-v2.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0022-combined-setup-review.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0023-schedule-import-history.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0024-qc-evidence-foundation.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0026-qc-run-verification.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0027-api-runtime-function-grants.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0028-run-line-timing-command.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0029-fill-missing-learned-values.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0030-run-outcome-command.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0031-recurring-import-staging.test.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0032-qc-advisory-references.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0026-qc-run-verification.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0032-qc-advisory-references.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0033-schedule-qa-and-reorder.test.sql" >/dev/null
"${PSQL[@]}" -c "
  DO \$\$
  DECLARE
    v_facility uuid;
    v_manager uuid;
  BEGIN
    SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;
    v_manager := '89000000-0000-4000-8000-000000000001';
    INSERT INTO v3.staff_accounts(id, username, password_hash, disabled)
    VALUES (v_manager, 'Schema0034Manager', '$BOOTSTRAP_HASH', false);
    INSERT INTO v3.user_roles(user_id, role_name) VALUES (v_manager, 'manager');
    INSERT INTO v3.qc_planning_lists(
      facility_id, list_id, production_date, kind, revision, notes,
      created_by, created_at, updated_by, updated_at
    ) VALUES (
      v_facility, '89000000-0000-4000-8000-000000000034', DATE '2035-01-06',
      'label', 1, 'Preserved planning list', v_manager, clock_timestamp(), v_manager, clock_timestamp()
    );
    INSERT INTO v3.qc_planning_items(
      facility_id, list_id, item_id, position, source_kind, import_id,
      source_label, source_count, notes, created_at, updated_at
    ) VALUES (
      v_facility, '89000000-0000-4000-8000-000000000034',
      '89000000-0000-4000-8000-000000000035', 0, 'committed-import',
      '89000000-0000-4000-8000-000000000036', 'Preserved aggregate', 0, '',
      clock_timestamp(), clock_timestamp()
    );
    INSERT INTO v3.qc_planning_review_history(
      facility_id, list_id, item_id, review_revision, state, notes, actor_id
    ) VALUES (
      v_facility, '89000000-0000-4000-8000-000000000034',
      '89000000-0000-4000-8000-000000000035', 1, 'reviewed', 'Preserved review', v_manager
    );
    INSERT INTO v3.qc_command_receipts(facility_id, actor_id, request_id, request_hash, response)
    VALUES (
      v_facility, v_manager, 'schema-0033-planning-reconnect', repeat('b', 64),
      '{\"outcome\":\"accepted\",\"replayed\":false}'::jsonb
    );
  END
  \$\$;
" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0034-qc-upcoming-planning.sql" >/dev/null
"${PSQL[@]}" -c "
  DO \$\$
  DECLARE
    v_manager uuid;
    v_replay jsonb;
  BEGIN
    v_manager := '89000000-0000-4000-8000-000000000001';
    ASSERT (SELECT count(*) FROM v3.qc_planning_review_history
      WHERE list_id = '89000000-0000-4000-8000-000000000034') = 1,
      'The 0034 repeat migration erased planning review history';
    v_replay := v3.save_qc_planning_list(v_manager, 'schema-0033-planning-reconnect', repeat('b', 64),
      '89000000-0000-4000-8000-000000000034', 999,
      '{\"productionDate\":\"2035-01-06\",\"kind\":\"label\",\"notes\":\"Preserved planning list\",\"items\":[]}'::jsonb);
    ASSERT v_replay->>'outcome' = 'accepted' AND v_replay->>'replayed' = 'true',
      'The preserved 0033 planning receipt did not replay exactly';
    ASSERT (SELECT revision FROM v3.qc_planning_lists
      WHERE list_id = '89000000-0000-4000-8000-000000000034') = 1,
      'Receipt replay changed the preserved planning revision';
  END
  \$\$;
" >/dev/null
# The persisted receipt/list/history rows intentionally retain the actor UUID,
# but the synthetic enabled account must not consume the later bootstrap fixture.
"${PSQL[@]}" -c "DELETE FROM v3.staff_accounts WHERE id = '89000000-0000-4000-8000-000000000001';" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0034-qc-upcoming-planning.test.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0034-qc-upcoming-planning.test.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/supported-upgrade-rehearsal.test.sql"
# Slice 6: production-conversion coverage transaction test.
"${PSQL[@]}" -f "$ROOT/db/0035-production-conversion-coverage.test.sql" >/dev/null
ACCOUNT_FUNCTION_PRIVILEGES="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT has_function_privilege(current_user,
    'v3.accept_staff_invitation(text,text,text,text,text)', 'EXECUTE')
    AND has_function_privilege(current_user,
    'v3.complete_password_reset(text,text,text,text,text)', 'EXECUTE')
    AND NOT has_function_privilege(current_user,
    'v3.account_audit(uuid,uuid,text,uuid,text,uuid,text,jsonb)', 'EXECUTE')
    AND NOT has_function_privilege(current_user,
    'v3.purge_account_lifecycle_metadata(integer)', 'EXECUTE');
  RESET ROLE;
")"
if [[ "$ACCOUNT_FUNCTION_PRIVILEGES" != "t" ]]; then
  echo "Restricted API role has unsafe or incomplete account lifecycle function access." >&2
  exit 1
fi
SETUP_EDITOR_PRIVILEGES="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT has_function_privilege(current_user,
    'v3.list_setup_master_records(uuid,text,integer,text)', 'EXECUTE')
    AND has_function_privilege(current_user,
    'v3.stage_setup_master_edit(uuid,uuid,text,text,text,jsonb,text)', 'EXECUTE')
    AND NOT has_function_privilege(current_user,
    'v3.apply_setup_import_without_editor_fence(uuid,uuid,uuid)', 'EXECUTE')
    AND NOT has_function_privilege(current_user,
    'v3.apply_setup_catalog_import_without_editor_fence(uuid,uuid,uuid)', 'EXECUTE');
  RESET ROLE;
")"
if [[ "$SETUP_EDITOR_PRIVILEGES" != "t" ]]; then
  echo "Restricted API role has unsafe or incomplete setup editor function access." >&2
  exit 1
fi
ENCODED_DB_USER="$(python3 - "$DB_USER" <<'PY'
import sys
import urllib.parse

print(urllib.parse.quote(sys.argv[1], safe=""))
PY
)"
V3_TEST_ADMIN_URL="postgresql://$ENCODED_DB_USER@127.0.0.1:$PORT/v3_test"
V3_API_URL="postgresql://v3_api_login@127.0.0.1:$PORT/v3_test"
V3_TEST_ADMIN_URL="$V3_TEST_ADMIN_URL" V3_DATABASE_URL="$V3_API_URL" \
  NODE_ENV=development PORT=0 node "$ROOT/server/http-postgres.integration.mjs"
V3_TEST_ADMIN_URL="$V3_TEST_ADMIN_URL" V3_DATABASE_URL="$V3_API_URL" NODE_ENV=development \
  node "$ROOT/server/http-postgres.operational.integration.mjs"
"${PSQL[@]}" -f "$ROOT/db/0006-run-inventory-linkage.test.sql"
"${PSQL[@]}" -f "$ROOT/db/0008-reviewed-die-defaults.test.sql"
# The browser suites serve the built client. A missing or stale dist/ fails
# them with UI-timeout symptoms far from the cause, so fail fast and say why.
if [[ ! -f "$ROOT/dist/index.html" ]]; then
  echo "dist/ is missing; run 'pnpm build' before the database harness browser suites." >&2
  exit 1
fi
if [[ -n "$(find "$ROOT/client/src" -type f -newer "$ROOT/dist/index.html" -print -quit 2>/dev/null)" \
     || "$ROOT/client/vite.config.ts" -nt "$ROOT/dist/index.html" ]]; then
  echo "dist/ is older than client/src; run 'pnpm build' or the browser suites test stale UI." >&2
  exit 1
fi
V3_TEST_ADMIN_URL="$V3_TEST_ADMIN_URL" V3_DATABASE_URL="$V3_API_URL" NODE_ENV=development \
  node "$ROOT/server/http-postgres.browser.integration.mjs"
V3_TEST_ADMIN_URL="$V3_TEST_ADMIN_URL" V3_DATABASE_URL="$V3_API_URL" NODE_ENV=development \
  node "$ROOT/server/http-postgres.qc-browser.integration.mjs"
"${PSQL[@]}" -f "$ROOT/db/0007-staff-role-equivalents.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/db/0007-staff-role-equivalents.test.sql"
"${PSQL[@]}" -f "$ROOT/db/cutover-transfer-rehearsal.test.sql"

"${PSQL[@]}" -c "
  INSERT INTO v3.staff_accounts (id, username, password_hash, disabled)
  VALUES (
    '72000000-0000-4000-8000-000000000020',
    'V3InvitationRaceManager',
    'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==',
    false
  );
  INSERT INTO v3.user_roles (user_id, role_name)
  VALUES ('72000000-0000-4000-8000-000000000020', 'manager');
  INSERT INTO v3.staff_invitations (
    facility_id, id, token_hash, role_name, invited_by, expires_at
  )
  SELECT facility_id,
    '72000000-0000-4000-8000-000000000021',
    repeat('e', 64), 'operator',
    '72000000-0000-4000-8000-000000000020',
    clock_timestamp() + interval '24 hours'
  FROM v3.facility_scope WHERE singleton;
" >/dev/null
INVITATION_RACE_A_SQL="
  SET ROLE v3_api_test;
  SELECT v3.accept_staff_invitation(
    repeat('e', 64), 'V3InvitationRaceA',
    'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==',
    'invitation-race-a', repeat('b', 64)
  )->>'outcome';
  RESET ROLE;
"
INVITATION_RACE_B_SQL="
  SET ROLE v3_api_test;
  SELECT v3.accept_staff_invitation(
    repeat('e', 64), 'V3InvitationRaceB',
    'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==',
    'invitation-race-b', repeat('c', 64)
  )->>'outcome';
  RESET ROLE;
"
"${PSQL[@]}" -c "$INVITATION_RACE_A_SQL" > "$TMP_DIR/invitation-race-a" &
INVITATION_RACE_PID_A=$!
"${PSQL[@]}" -c "$INVITATION_RACE_B_SQL" > "$TMP_DIR/invitation-race-b" &
INVITATION_RACE_PID_B=$!
wait "$INVITATION_RACE_PID_A"
wait "$INVITATION_RACE_PID_B"
INVITATION_RACE_RESULTS="$(cat "$TMP_DIR/invitation-race-a" "$TMP_DIR/invitation-race-b" | sort | tr '\n' ' ')"
INVITATION_RACE_STATE="$("${PSQL[@]}" -c "
  SELECT
    (SELECT count(*) FROM v3.staff_accounts
      WHERE lower(username) IN ('v3invitationracea', 'v3invitationraceb'))
    || '|' ||
    (SELECT status FROM v3.staff_invitations
      WHERE id = '72000000-0000-4000-8000-000000000021')
    || '|' ||
    (SELECT count(*) FROM v3.account_command_receipts
      WHERE actor_key = 'public' AND command_id IN ('invitation-race-a', 'invitation-race-b'))
    || '|' ||
    (SELECT count(*) FROM v3.account_audit_events
      WHERE action = 'invitation_accepted'
        AND entity_id = '72000000-0000-4000-8000-000000000021');
")"
if [[ "$INVITATION_RACE_RESULTS" != "accepted invalid " || "$INVITATION_RACE_STATE" != "1|consumed|1|1" ]]; then
  echo "Concurrent invitation acceptance did not converge on one account: $INVITATION_RACE_RESULTS / $INVITATION_RACE_STATE" >&2
  exit 1
fi

QC26_RACE_FACILITY="$("${PSQL[@]}" -c "SELECT facility_id FROM v3.facility_scope WHERE singleton;")"
QC26_RACE_MANAGER="26200000-0000-4000-8000-000000000001"
QC26_RACE_RECORDER="26200000-0000-4000-8000-000000000002"
QC26_RACE_RUN="26200000-0000-4000-8000-000000000010"
"${PSQL[@]}" -c "
  INSERT INTO v3.staff_accounts (id, username, password_hash, disabled) VALUES
    ('$QC26_RACE_MANAGER', 'QC26RaceManager', 'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==', false),
    ('$QC26_RACE_RECORDER', 'QC26RaceRecorder', 'argon2id\$v=19\$m=19456,t=2,p=1\$c2FsdA==\$aGFzaA==', false);
  INSERT INTO v3.roles (name, capabilities)
    VALUES ('qc-recorder-26-race', '[\"record-qc\"]'::jsonb);
  INSERT INTO v3.user_roles (user_id, role_name) VALUES
    ('$QC26_RACE_MANAGER', 'manager'), ('$QC26_RACE_RECORDER', 'qc-recorder-26-race');
  INSERT INTO v3.runs (
    facility_id, id, status, created_at, updated_at, setup_snapshot, production_date
  ) VALUES (
    '$QC26_RACE_FACILITY', '$QC26_RACE_RUN', 'planned', clock_timestamp(), clock_timestamp(),
    '{\"label\":\"QC26 race\",\"targetCases\":1}'::jsonb, DATE '2032-06-27'
  );
" >/dev/null

"${PSQL[@]}" > "$TMP_DIR/qc26-cleaning-race" <<SQL &
BEGIN;
SET ROLE v3_api_test;
CREATE TEMP TABLE qc26_cleaning_race_result AS
SELECT v3.record_qc_cleaning(
  '$QC26_RACE_RECORDER', '0026-race-cleaning', repeat('a', 64), '$QC26_RACE_RUN',
  '{"area":"Race mixer","status":"cleaned","notes":""}'::jsonb
) AS result;
\! touch $TMP_DIR/qc26-cleaning-ready
SELECT pg_sleep(1);
COMMIT;
RESET ROLE;
SELECT result->>'outcome' FROM qc26_cleaning_race_result;
SQL
QC26_CLEANING_PID=$!
for _ in {1..100}; do
  [[ -f "$TMP_DIR/qc26-cleaning-ready" ]] && break
  if ! kill -0 "$QC26_CLEANING_PID" 2>/dev/null; then
    cat "$TMP_DIR/qc26-cleaning-race" >&2
    echo "QC cleaning race fixture failed before acquiring the run lock." >&2
    exit 1
  fi
  sleep 0.05
done
[[ -f "$TMP_DIR/qc26-cleaning-ready" ]] || { echo "QC cleaning race did not become ready." >&2; exit 1; }
QC26_CLEANING_SIGNOFF="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT result->>'outcome' FROM (
    SELECT v3.sign_off_qc_run(
      '$QC26_RACE_MANAGER', '0026-race-cleaning-signoff', repeat('b', 64), '$QC26_RACE_RUN', 0
    ) AS result
  ) AS signoff;
  RESET ROLE;
")"
wait "$QC26_CLEANING_PID"
QC26_CLEANING_OUTCOME="$(tr -d '[:space:]' < "$TMP_DIR/qc26-cleaning-race")"
if [[ "$QC26_CLEANING_OUTCOME" != "accepted" || "$QC26_CLEANING_SIGNOFF" != "conflict" ]]; then
  echo "Concurrent cleaning/sign-off did not fence unseen evidence: $QC26_CLEANING_OUTCOME / $QC26_CLEANING_SIGNOFF" >&2
  exit 1
fi

"${PSQL[@]}" > "$TMP_DIR/qc26-lot-race" <<SQL &
BEGIN;
SET ROLE v3_api_test;
CREATE TEMP TABLE qc26_lot_race_result AS
SELECT v3.record_qc_lot(
  '$QC26_RACE_RECORDER', '0026-race-lot', repeat('c', 64), '$QC26_RACE_RUN',
  '{"productCode":"QC26-RACE","lotNumber":"RACE-LOT","notes":""}'::jsonb
) AS result;
\! touch $TMP_DIR/qc26-lot-ready
SELECT pg_sleep(1);
COMMIT;
RESET ROLE;
SELECT result->>'outcome' FROM qc26_lot_race_result;
SQL
QC26_LOT_PID=$!
for _ in {1..100}; do
  [[ -f "$TMP_DIR/qc26-lot-ready" ]] && break
  if ! kill -0 "$QC26_LOT_PID" 2>/dev/null; then
    cat "$TMP_DIR/qc26-lot-race" >&2
    echo "QC lot race fixture failed before acquiring the run lock." >&2
    exit 1
  fi
  sleep 0.05
done
[[ -f "$TMP_DIR/qc26-lot-ready" ]] || { echo "QC lot race did not become ready." >&2; exit 1; }
QC26_LOT_SIGNOFF="$("${PSQL[@]}" -c "
  SET ROLE v3_api_test;
  SELECT result->>'outcome' FROM (
    SELECT v3.sign_off_qc_run(
      '$QC26_RACE_MANAGER', '0026-race-lot-signoff', repeat('d', 64), '$QC26_RACE_RUN', 1
    ) AS result
  ) AS signoff;
  RESET ROLE;
")"
wait "$QC26_LOT_PID"
QC26_LOT_OUTCOME="$(tr -d '[:space:]' < "$TMP_DIR/qc26-lot-race")"
QC26_RACE_STATE="$("${PSQL[@]}" -c "
  SELECT r.status || '|' || r.revision || '|' ||
    (SELECT count(*) FROM v3.qc_records q WHERE q.run_id = r.id) || '|' ||
    (SELECT count(*) FROM v3.qc_run_signoffs s WHERE s.run_id = r.id) || '|' ||
    (SELECT count(*) FROM v3.run_events e WHERE e.run_id = r.id) || '|' ||
    (SELECT count(*) FROM v3.inventory_movements m WHERE m.run_id = r.id)
  FROM v3.runs r WHERE r.facility_id = '$QC26_RACE_FACILITY' AND r.id = '$QC26_RACE_RUN';
")"
if [[ "$QC26_LOT_OUTCOME" != "accepted" || "$QC26_LOT_SIGNOFF" != "conflict" || "$QC26_RACE_STATE" != "planned|0|2|0|0|0" ]]; then
  echo "Concurrent lot/sign-off or production isolation failed: $QC26_LOT_OUTCOME / $QC26_LOT_SIGNOFF / $QC26_RACE_STATE" >&2
  exit 1
fi
# The disposable database teardown removes these fixtures and their append-only audit.

# Importer gauntlet runs last: it truncates data tables (staff/session/bootstrap
# fixtures preserved) so its residue-free assertions hold on the shared database.
V3_TEST_ADMIN_URL="$V3_TEST_ADMIN_URL" V3_DATABASE_URL="$V3_API_URL" NODE_ENV=development \
  node "$ROOT/server/http-postgres.importers.integration.mjs"

printf 'Run schema and lifecycle checks passed.\n'
printf 'Concurrent first-manager bootstrap passed: exactly one manager was created.\n'
printf 'Restricted API role check passed: %s\n' "$API_ROLE_RESULT"
printf 'Restricted API station worker function access passed: %s\n' "$API_WORKER_ACCESS"
printf 'V3 auth function access passed: %s\n' "$API_AUTH_LOOKUP / session lookup / revoke"
printf 'Restricted API role has no direct table access (runs and auth data).\n'
printf 'Restricted API run creation passed: %s\n' "$CREATE_RESULT"
printf 'Run creation replay passed: %s\n' "$REPLAY_RESULT"
printf 'Facility-scoped run reads passed: %s\n' "$READ_RESULT"
printf 'Concurrent run creation passed: %s (%s)\n' "$CREATE_RACE_FLAGS" "$CREATE_RACE_STATE"
printf 'Same-key retry race passed: %s\n' "$SAME_RESULTS"
printf 'Competing revision race passed: %s\n' "$CONFLICT_RESULTS"
printf 'Concurrent station revision race passed: %s (%s)\n' "$STATION_CONFLICT_RESULTS" "$STATION_FINAL_STATE"
printf 'Competing station worker lease claim passed: %s\n' "$LEASE_RACE_RESULTS"
printf 'Stored state and event counts passed: %s\n' "$FINAL_STATE"
printf 'Concurrent stock adjustment and ledger reconciliation passed: %s\n' "$STOCK_RACE_STATE"
printf 'V3 run-to-inventory snapshot, shortage, and retry checks passed.\n'
printf 'Restricted API run/inventory command grants passed: %s\n' "$INVENTORY_COMPLETION_PRIVILEGES"
printf 'Synthetic setup family count, identity, replay, rollback, undo, and facility-scope checks passed.\n'
printf 'Synthetic V1-to-V3 setup and staff transfer rehearsal passed.\n'
printf 'Schema 0033 to 0034 planning/history preservation, repeat migrations, and restricted-role reconnect replay passed.\n'
printf 'Account lifecycle function grants passed: %s\n' "$ACCOUNT_FUNCTION_PRIVILEGES"
printf 'Concurrent invitation acceptance passed: %s (%s)\n' "$INVITATION_RACE_RESULTS" "$INVITATION_RACE_STATE"
printf 'Runtime function grants and full importer gauntlet passed.\n'
