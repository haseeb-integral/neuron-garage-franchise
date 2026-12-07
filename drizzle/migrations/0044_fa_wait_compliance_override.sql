-- The admin compliance override (candidate_compliance.compliance_override) now also skips the
-- 7-day finished-agreement wait for that one prospect. The day counts themselves do not change.

-- 1) Turning the override on needs a reason and an admin. Enforced here, not only on the screen.
CREATE OR REPLACE FUNCTION public.guard_compliance_override() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_turning_on boolean; v_email text;
BEGIN
  IF NOT NEW.compliance_override THEN RETURN NEW; END IF;
  v_turning_on := TG_OP = 'INSERT' OR NOT OLD.compliance_override;
  IF NOT v_turning_on AND NEW.override_reason IS NOT DISTINCT FROM OLD.override_reason THEN RETURN NEW; END IF;
  IF coalesce(btrim(NEW.override_reason), '') = '' THEN
    RAISE EXCEPTION 'A reason is required to turn on the compliance override.';
  END IF;
  IF v_uid IS NOT NULL AND NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Only an admin can turn on the compliance override.';
  END IF;
  IF TG_OP = 'INSERT' THEN
    BEGIN
      SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    EXCEPTION WHEN OTHERS THEN v_email := NULL;
    END;
    NEW.override_by := v_email;
    NEW.override_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_compliance_override() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_a_compliance_override_guard BEFORE INSERT OR UPDATE ON public.candidate_compliance
  FOR EACH ROW EXECUTE FUNCTION public.guard_compliance_override();

-- 2) One reader for "is the wait overridden for this prospect". Staff may ask about anyone;
--    a prospect only about themselves, and never sees the reason or who set it.
CREATE OR REPLACE FUNCTION public.fa_wait_overridden(_candidate_id uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NOT NULL AND NOT public.is_staff(v_uid)
     AND public.portal_candidate_id(v_uid) IS DISTINCT FROM _candidate_id THEN
    RETURN false;
  END IF;
  RETURN coalesce((SELECT c.compliance_override FROM public.candidate_compliance c
                    WHERE c.candidate_id = _candidate_id LIMIT 1), false);
END $$;
REVOKE ALL ON FUNCTION public.fa_wait_overridden(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fa_wait_overridden(uuid) TO authenticated, service_role;

-- 3) Hard stop on early agreement signatures, unless the override is on for that prospect.
--    An early signature saved under the override is stamped with who, when and why.
CREATE OR REPLACE FUNCTION public.enforce_fa_seven_day_wait() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_delivery uuid; v_candidate uuid; v_status text; v_sent timestamptz; v_earliest date;
        v_override boolean; v_reason text; v_by text; v_at timestamptz;
BEGIN
  SELECT p.delivery_id, p.candidate_id INTO v_delivery, v_candidate FROM public.fa_packets p WHERE p.id = NEW.packet_id;
  IF v_delivery IS NULL THEN
    RAISE EXCEPTION 'The finished franchise agreement has not been sent to this prospect yet.';
  END IF;
  SELECT d.status, d.sent_at INTO v_status, v_sent FROM public.fa_deliveries d WHERE d.id = v_delivery;
  IF v_status IS DISTINCT FROM 'sent' OR v_sent IS NULL THEN
    RAISE EXCEPTION 'The finished franchise agreement has not been confirmed sent to this prospect yet.';
  END IF;
  v_earliest := public.fa_earliest_signing_date(v_sent);
  IF (NEW.signed_at AT TIME ZONE 'America/Denver')::date < v_earliest THEN
    SELECT c.compliance_override, c.override_reason, c.override_by, c.override_at
      INTO v_override, v_reason, v_by, v_at
      FROM public.candidate_compliance c WHERE c.candidate_id = v_candidate LIMIT 1;
    IF NOT coalesce(v_override, false) THEN
      RAISE EXCEPTION 'The franchise agreement cannot be signed before %. The prospect must have the finished agreement for 7 days.', v_earliest;
    END IF;
    NEW.fields := coalesce(NEW.fields, '{}'::jsonb) || jsonb_build_object('wait_override', jsonb_build_object(
      'reason', v_reason, 'set_by', v_by, 'set_at', v_at, 'earliest_signing_date', v_earliest));
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_fa_seven_day_wait() FROM PUBLIC, anon, authenticated;

-- 4) Self-check. Tries an early signature with the override off and on, then undoes every test row.
--    Skipped when no prospect is inside the 7-day wait. A failed check stops this whole change.
DO $$
DECLARE v_packet uuid; v_cand uuid; v_delivery uuid; v_sha text; v_signer uuid; v_state text; v_msg text; v_fields jsonb;
BEGIN
  SELECT p.id, p.candidate_id, d.id, d.file_sha256 INTO v_packet, v_cand, v_delivery, v_sha
    FROM public.fa_packets p
    JOIN public.fa_deliveries d ON d.candidate_id = p.candidate_id AND d.status = 'sent' AND d.sent_at IS NOT NULL
    JOIN public.candidate_compliance c ON c.candidate_id = p.candidate_id
   WHERE p.status = 'draft'
     AND public.fa_earliest_signing_date(d.sent_at) > (now() AT TIME ZONE 'America/Denver')::date
     AND NOT EXISTS (SELECT 1 FROM public.fa_signers s WHERE s.packet_id = p.id)
   LIMIT 1;
  IF v_packet IS NULL THEN RETURN; END IF;
  BEGIN
    UPDATE public.fa_packets SET delivery_id = v_delivery WHERE id = v_packet;
    INSERT INTO public.fa_signers (packet_id, role, name, email) VALUES (v_packet, 'franchisee', 'Self Check', 'selfcheck@example.com')
      RETURNING id INTO v_signer;

    -- Override off: the early signature must be refused.
    UPDATE public.candidate_compliance SET compliance_override = false, override_reason = NULL WHERE candidate_id = v_cand;
    IF public.fa_wait_overridden(v_cand) THEN RAISE EXCEPTION 'SELFCHECK FAILED: lookup says on while off'; END IF;
    BEGIN
      INSERT INTO public.fa_signatures (packet_id, signer_id, component, signer_name, signed_text, fields,
          esign_consent_text, esign_consent_version, esign_consent_at, document_sha256, signed_at, email)
        VALUES (v_packet, v_signer, 'exhibit_a', 'Self Check', 'self check', '{}'::jsonb, 'self check', 'v0', now(), v_sha, now(), 'selfcheck@example.com');
      RAISE EXCEPTION 'SELFCHECK FAILED: early signature saved with the override off';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE '%cannot be signed before%' THEN RAISE EXCEPTION 'SELFCHECK FAILED (override off): % %', v_state, v_msg; END IF;
    END;

    -- A reason is required.
    BEGIN
      UPDATE public.candidate_compliance SET compliance_override = true, override_reason = '  ' WHERE candidate_id = v_cand;
      RAISE EXCEPTION 'SELFCHECK FAILED: override turned on without a reason';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE 'A reason is required%' THEN RAISE EXCEPTION 'SELFCHECK FAILED (reason): %', v_msg; END IF;
    END;

    -- A signed-in account that is not an admin cannot turn it on.
    PERFORM set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
    BEGIN
      UPDATE public.candidate_compliance SET compliance_override = true, override_reason = 'Self check' WHERE candidate_id = v_cand;
      RAISE EXCEPTION 'SELFCHECK FAILED: a non-admin turned the override on';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg NOT LIKE 'Only an admin%' THEN RAISE EXCEPTION 'SELFCHECK FAILED (admin): %', v_msg; END IF;
    END;
    PERFORM set_config('request.jwt.claims', '', true);

    -- Override on: the early signature is saved and stamped with the reason.
    UPDATE public.candidate_compliance SET compliance_override = true, override_reason = 'Self check' WHERE candidate_id = v_cand;
    IF NOT public.fa_wait_overridden(v_cand) THEN RAISE EXCEPTION 'SELFCHECK FAILED: lookup says off while on'; END IF;
    INSERT INTO public.fa_signatures (packet_id, signer_id, component, signer_name, signed_text, fields,
        esign_consent_text, esign_consent_version, esign_consent_at, document_sha256, signed_at, email)
      VALUES (v_packet, v_signer, 'exhibit_a', 'Self Check', 'self check', '{"typed_name":"Self Check"}'::jsonb, 'self check', 'v0', now(), v_sha, now(), 'selfcheck@example.com')
      RETURNING fields INTO v_fields;
    IF v_fields->'wait_override'->>'reason' IS DISTINCT FROM 'Self check' OR v_fields->>'typed_name' IS DISTINCT FROM 'Self Check'
       OR v_fields->'wait_override'->>'earliest_signing_date' IS NULL THEN
      RAISE EXCEPTION 'SELFCHECK FAILED: signature not stamped correctly: %', v_fields;
    END IF;

    RAISE EXCEPTION 'selfcheck passed, undoing test rows' USING ERRCODE = 'ZZ001';
  EXCEPTION WHEN SQLSTATE 'ZZ001' THEN
    PERFORM set_config('request.jwt.claims', '', true);
  END;
END $$;