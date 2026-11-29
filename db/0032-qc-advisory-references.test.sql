\set QUIET on
\pset footer off

BEGIN;

DO $$
DECLARE
  v_facility uuid;
  v_manager uuid := '27000000-0000-4000-8000-000000000001';
  v_recorder uuid := '27000000-0000-4000-8000-000000000002';
  v_operator uuid := '27000000-0000-4000-8000-000000000003';
  v_disabled uuid := '27000000-0000-4000-8000-000000000004';
  v_revoked uuid := '27000000-0000-4000-8000-000000000005';
  v_run uuid := '27000000-0000-4000-8000-000000000010';
  v_other_run uuid := '27000000-0000-4000-8000-000000000011';
  v_label uuid := '27000000-0000-4000-8000-000000000020';
  v_date uuid := '27000000-0000-4000-8000-000000000021';
  v_duplicate uuid := '27000000-0000-4000-8000-000000000022';
  v_withdrawn uuid := '27000000-0000-4000-8000-000000000023';
  v_result jsonb;
  v_first jsonb;
  v_before jsonb;
  v_count integer;
  v_index integer;
  v_cursor text;
BEGIN
  SELECT facility_id INTO STRICT v_facility FROM v3.facility_scope WHERE singleton;
  INSERT INTO v3.staff_accounts(id, username, password_hash, disabled) VALUES
    (v_manager, 'QC27Manager', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_recorder, 'QC27Recorder', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_operator, 'QC27Operator', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_disabled, 'QC27Disabled', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false),
    (v_revoked, 'QC27Revoked', 'argon2id$v=19$m=19456,t=2,p=1$c2FsdA==$aGFzaA==', false);
  INSERT INTO v3.roles(name, capabilities) VALUES ('qc-recorder-27', '["record-qc"]'::jsonb);
  INSERT INTO v3.user_roles(user_id, role_name) VALUES
    (v_manager, 'manager'), (v_recorder, 'qc-recorder-27'), (v_operator, 'operator'),
    (v_disabled, 'qc-recorder-27'), (v_revoked, 'manager');
  INSERT INTO v3.runs(facility_id,id,status,created_at,updated_at,setup_snapshot,production_date) VALUES
    (v_facility,v_run,'planned',clock_timestamp(),clock_timestamp(),
      '{"label":"QC27 synthetic run","targetCases":1}'::jsonb,DATE '2032-06-27'),
    ('26000000-0000-4000-8000-00000000ffff',v_other_run,'planned',clock_timestamp(),clock_timestamp(),
      '{"label":"Other facility","targetCases":1}'::jsonb,DATE '2032-06-27');
  SELECT to_jsonb(r) INTO v_before FROM v3.runs r WHERE r.id = v_run;

  v_first := v3.publish_qc_reference(v_manager, '0027-publish-label', repeat('a',64), v_label, 0,
    jsonb_build_object('kind','label','subject','Shipper front',
      'text',normalize(btrim(E'  Cafe\u0301 A  '),NFC)));
  ASSERT v_first#>>'{reference,text}' = E'Caf\u00e9 A', 'NFC/boundary normalization failed';
  ASSERT v_first#>>'{reference,revision}' = '1' AND v_first#>>'{reference,status}' = 'active',
    'Published reference head is not canonical';
  ASSERT jsonb_array_length(v_first->'references') = 1, 'Reference list did not include publication';

  v_result := v3.publish_qc_reference(v_manager, '0027-publish-label', repeat('a',64), v_label, 0,
    jsonb_build_object('kind','label','subject','Shipper front','text',E'Caf\u00e9 A'));
  ASSERT v_result = v_first || '{"replayed":true}'::jsonb, 'Exact publication retry was not original';
  BEGIN
    PERFORM v3.publish_qc_reference(v_manager, '0027-publish-label', repeat('b',64), v_label, 0,
      '{"kind":"label","subject":"Shipper front","text":"Different"}'::jsonb);
    RAISE EXCEPTION 'Request-ID reuse with different bytes was accepted';
  EXCEPTION WHEN SQLSTATE 'P2002' THEN NULL;
  END;
  v_result := v3.publish_qc_reference(v_manager, '0027-stale-publish', repeat('c',64), v_label, 0,
    '{"kind":"label","subject":"Shipper front","text":"Stale"}'::jsonb);
  ASSERT v_result->>'outcome' = 'conflict', 'Stale publication did not conflict';
  ASSERT (SELECT count(*) FROM v3.qc_reference_versions WHERE reference_id = v_label) = 1,
    'Stale publication created a version';

  v_result := v3.publish_qc_reference(v_manager, '0027-revise-label', repeat('d',64), v_label, 1,
    '{"kind":"label","subject":"Shipper front","text":"Café  A"}'::jsonb);
  ASSERT v_result#>>'{reference,revision}' = '2', 'Reference revision did not advance';
  ASSERT jsonb_array_length(v_result#>'{reference,versions}') = 2, 'Immutable version history missing';

  v_result := v3.record_qc_label_check(v_recorder, '0027-stale-check', repeat('e',64), v_run,
    '{"subject":"Shipper front","observedText":"Café  A","referenceId":"27000000-0000-4000-8000-000000000020","expectedReferenceRevision":1,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,outcome}' = 'not-evaluated'
    AND v_result#>>'{record,details,notEvaluatedReason}' = 'stale'
    AND v_result#>>'{record,details,reference,revision}' = '2', 'Stale reference was evaluated';
  v_result := v3.record_qc_label_check(v_recorder, '0027-match', repeat('f',64), v_run,
    jsonb_build_object('subject',normalize(btrim(' Shipper front '),NFC),
      'observedText',normalize(btrim(E' Cafe\u0301  A '),NFC),
      'referenceId',v_label,'expectedReferenceRevision',2,'notes',' Literal match '));
  ASSERT v_result#>>'{record,details,outcome}' = 'pass'
    AND v_result#>>'{record,details,comparison}' = 'literal-nfc-trim'
    AND v_result#>>'{record,details,notes}' = 'Literal match', 'Literal NFC match failed';
  v_first := v3.record_qc_label_check(v_recorder, '0027-case', repeat('0',64), v_run,
    '{"subject":"Shipper front","observedText":"café  A","referenceId":null,"expectedReferenceRevision":2,"notes":""}'::jsonb);
  ASSERT v_first#>>'{record,details,outcome}' = 'fail', 'Case folding incorrectly occurred';
  v_result := v3.record_qc_label_check(v_recorder, '0027-punctuation', repeat('1',64), v_run,
    '{"subject":"Shipper front","observedText":"Café  A.","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,outcome}' = 'fail', 'Punctuation folding incorrectly occurred';
  v_result := v3.record_qc_label_check(v_recorder, '0027-spacing', repeat('2',64), v_run,
    '{"subject":"Shipper front","observedText":"Café A","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,outcome}' = 'fail', 'Internal-space folding incorrectly occurred';

  PERFORM v3.publish_qc_reference(v_manager, '0027-publish-date', repeat('3',64), v_date, 0,
    '{"kind":"date-code","subject":"Shipper front","text":"02 JUN 2032"}'::jsonb);
  v_result := v3.record_qc_date_code_check(v_recorder, '0027-date-literal', repeat('4',64), v_run,
    '{"subject":"Shipper front","observedText":"2032-06-02","referenceId":"27000000-0000-4000-8000-000000000021","expectedReferenceRevision":1,"notes":"No date decoding"}'::jsonb);
  ASSERT v_result#>>'{record,details,outcome}' = 'fail', 'Date text was decoded or mapped';
  v_result := v3.record_qc_label_check(v_recorder, '0027-inapplicable', repeat('5',64), v_run,
    '{"subject":"Shipper front","observedText":"02 JUN 2032","referenceId":"27000000-0000-4000-8000-000000000021","expectedReferenceRevision":1,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,notEvaluatedReason}' = 'inapplicable',
    'Wrong-kind reference was applicable';
  v_result := v3.record_qc_label_check(v_recorder, '0027-missing', repeat('6',64), v_run,
    '{"subject":"No reference","observedText":"Anything","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,notEvaluatedReason}' = 'missing'
    AND v_result#>>'{record,details,outcome}' = 'not-evaluated', 'Missing reference was evaluated';

  PERFORM v3.publish_qc_reference(v_manager, '0027-ambiguous', repeat('7',64), v_duplicate, 0,
    '{"kind":"label","subject":"Shipper front","text":"Café  A"}'::jsonb);
  v_result := v3.record_qc_label_check(v_recorder, '0027-ambiguous-check', repeat('8',64), v_run,
    '{"subject":"Shipper front","observedText":"Café  A","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,notEvaluatedReason}' = 'ambiguous'
    AND v_result#>'{record,details,reference}' = 'null'::jsonb, 'Ambiguous reference was selected';

  PERFORM v3.publish_qc_reference(v_manager, '0027-withdraw-fixture', repeat('9',64), v_withdrawn, 0,
    '{"kind":"label","subject":"Withdrawn subject","text":"OLD"}'::jsonb);
  v_result := v3.set_qc_reference_status(v_manager, '0027-withdraw', repeat('a',64), v_withdrawn, 1, 'withdrawn');
  ASSERT v_result#>>'{reference,revision}' = '2' AND v_result#>>'{reference,status}' = 'withdrawn',
    'Withdrawal did not create a new version';
  v_result := v3.record_qc_label_check(v_recorder, '0027-withdrawn-check', repeat('b',64), v_run,
    '{"subject":"Withdrawn subject","observedText":"OLD","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,notEvaluatedReason}' = 'withdrawn', 'Withdrawn reference was evaluated';
  v_result := v3.record_qc_label_check(v_recorder, '0027-withdrawn-explicit', repeat('c',64), v_run,
    '{"subject":"Withdrawn subject","observedText":"OLD","referenceId":"27000000-0000-4000-8000-000000000023","expectedReferenceRevision":2,"notes":""}'::jsonb);
  ASSERT v_result#>>'{record,details,reference,text}' = 'OLD'
    AND v_result#>>'{record,details,reference,status}' = 'withdrawn', 'Withdrawal snapshot was not retained';
  v_result := v3.set_qc_reference_status(v_manager, '0027-stale-status', repeat('d',64), v_withdrawn, 1, 'active');
  ASSERT v_result->>'outcome' = 'conflict', 'Stale status edit did not conflict';
  PERFORM v3.set_qc_reference_status(v_manager, '0027-reactivate', repeat('e',64), v_withdrawn, 2, 'active');
  ASSERT (SELECT count(*) FROM v3.qc_reference_versions WHERE reference_id = v_withdrawn) = 3,
    'Reactivation history was not immutable';

  v_result := v3.record_qc_label_check(v_recorder, '0027-historical', repeat('f',64), v_run,
    '{"subject":"Shipper front","observedText":"Café  A","referenceId":"27000000-0000-4000-8000-000000000020","expectedReferenceRevision":2,"notes":""}'::jsonb);
  PERFORM v3.publish_qc_reference(v_manager, '0027-later-revision', repeat('0',64), v_label, 2,
    '{"kind":"label","subject":"Shipper front","text":"NEW"}'::jsonb);
  ASSERT v_result#>>'{record,details,reference,text}' = 'Café  A', 'Pre-revision result changed in memory';
  ASSERT (SELECT details#>>'{reference,text}' FROM v3.qc_records
    WHERE record_id = (v_result#>>'{record,recordId}')::uuid) = 'Café  A',
    'Later reference revision rewrote historical evidence';

  BEGIN
    UPDATE v3.qc_reference_versions SET exact_text = 'MUTATED' WHERE reference_id = v_label AND revision = 1;
    RAISE EXCEPTION 'Reference version was mutable';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
  BEGIN
    DELETE FROM v3.qc_reference_versions WHERE reference_id = v_label AND revision = 1;
    RAISE EXCEPTION 'Reference version was deletable';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
  BEGIN
    PERFORM v3.publish_qc_reference(v_recorder, '0027-role-publish', repeat('1',64), gen_random_uuid(), 0,
      '{"kind":"label","subject":"Denied","text":"Denied"}'::jsonb);
    RAISE EXCEPTION 'Record-only role published a reference';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM v3.record_qc_label_check(v_operator, '0027-role-check', repeat('2',64), v_run,
      '{"subject":"Shipper front","observedText":"NEW","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
    RAISE EXCEPTION 'Operator recorded literal evidence';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM v3.record_qc_label_check(v_recorder, '0027-cross-facility', repeat('3',64), v_other_run,
      '{"subject":"Shipper front","observedText":"NEW","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
    RAISE EXCEPTION 'Cross-facility literal evidence was accepted';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL;
  END;
  UPDATE v3.staff_accounts SET disabled = true WHERE id = v_disabled;
  BEGIN
    PERFORM v3.record_qc_label_check(v_disabled, '0027-disabled', repeat('4',64), v_run,
      '{"subject":"Shipper front","observedText":"NEW","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
    RAISE EXCEPTION 'Disabled actor recorded literal evidence';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  DELETE FROM v3.user_roles WHERE user_id = v_revoked;
  BEGIN
    PERFORM v3.set_qc_reference_status(v_revoked, '0027-revoked', repeat('5',64), v_label, 3, 'withdrawn');
    RAISE EXCEPTION 'Revoked actor changed reference status';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM v3.record_qc_label_check(v_recorder, '0027-unnormalized', repeat('6',64), v_run,
      '{"subject":"Shipper front","observedText":" NEW ","referenceId":null,"expectedReferenceRevision":null,"notes":""}'::jsonb);
    RAISE EXCEPTION 'Unnormalized direct SQL observation was accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;

  FOR v_index IN 1..55 LOOP
    PERFORM v3.publish_qc_reference(v_manager, '0027-page-' || v_index,
      substr(md5('0027-page-' || v_index),1,32) || substr(md5('0027-page-' || v_index),1,32),
      gen_random_uuid(), 0, jsonb_build_object('kind','date-code',
        'subject','Page ' || lpad(v_index::text,2,'0'),'text','PAGE'));
  END LOOP;
  v_result := v3.list_qc_references(v_manager, '{"kind":"date-code"}'::jsonb, NULL);
  ASSERT jsonb_array_length(v_result->'references') = 50 AND v_result->>'nextCursor' IS NOT NULL,
    'Reference listing was not bounded to 50';
  v_cursor := v_result->>'nextCursor';
  ASSERT v_cursor ~ '^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$', 'Generated cursor has invalid shape: ' || v_cursor;
  v_result := v3.list_qc_references(v_manager, '{"kind":"date-code"}'::jsonb, v_cursor);
  ASSERT jsonb_array_length(v_result->'references') >= 6 AND v_result->'nextCursor' = 'null'::jsonb,
    'Reference cursor did not return the remaining page';

  SELECT to_jsonb(r) INTO v_result FROM v3.runs r WHERE r.id = v_run;
  ASSERT v_result = v_before, 'Literal checks mutated run state';
  ASSERT (SELECT count(*) FROM v3.run_events WHERE run_id = v_run) = 0, 'Literal checks created run events';
  ASSERT (SELECT count(*) FROM v3.inventory_movements WHERE run_id = v_run) = 0,
    'Literal checks created inventory movements';
  ASSERT (SELECT count(*) FROM v3.qc_audit_events WHERE facility_id = v_facility)
       = (SELECT count(*) FROM v3.qc_records WHERE facility_id = v_facility),
    'Reference/check evidence and audit were not one-for-one';
  ASSERT (SELECT count(*) FROM v3.qc_outbox_events WHERE facility_id = v_facility)
       = (SELECT count(*) FROM v3.qc_records WHERE facility_id = v_facility),
    'Reference/check evidence and outbox were not one-for-one';
END
$$;

ROLLBACK;

SELECT '0032 QC advisory reference SQL tests passed' AS result;
