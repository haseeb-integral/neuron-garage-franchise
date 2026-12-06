ALTER TABLE public.fa_packets ADD COLUMN delivery_id uuid REFERENCES public.fa_deliveries(id);
CREATE INDEX fa_packets_delivery_idx ON public.fa_packets (delivery_id);
COMMENT ON COLUMN public.fa_packets.delivery_id IS 'The finished agreement copy (Exhibit A filled in) the prospect was sent and is signing.';

-- ONE place for the agreement waiting rule. The prospect must hold the finished agreement for
-- 7 full calendar days. The count starts the day after it was sent, so signing opens on day 8.
CREATE OR REPLACE FUNCTION public.fa_earliest_signing_date(_sent timestamptz) RETURNS date
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (_sent AT TIME ZONE 'America/Denver')::date + 8
$$;

-- The newest finished agreement copy confirmed sent to one candidate, with its waiting period.
-- Staff may ask about anyone; a prospect only about themselves.
CREATE OR REPLACE FUNCTION public.fa_finished_copy_status(_candidate_id uuid)
RETURNS TABLE (
  delivery_id uuid, file_name text, file_sha256 text, template_id uuid, template_sha256 text,
  geographic_area text, page_count integer, sent_at timestamptz, earliest_signing_date date, wait_over boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NOT NULL AND NOT public.is_staff(v_uid)
     AND public.portal_candidate_id(v_uid) IS DISTINCT FROM _candidate_id THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT d.id, d.file_name, d.file_sha256, d.template_id, d.template_sha256, d.geographic_area, d.page_count,
           d.sent_at, public.fa_earliest_signing_date(d.sent_at),
           (now() AT TIME ZONE 'America/Denver')::date >= public.fa_earliest_signing_date(d.sent_at)
      FROM public.fa_deliveries d
     WHERE d.candidate_id = _candidate_id AND d.status = 'sent' AND d.sent_at IS NOT NULL
     ORDER BY d.sent_at DESC
     LIMIT 1;
END $$;
REVOKE ALL ON FUNCTION public.fa_finished_copy_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fa_finished_copy_status(uuid) TO authenticated, service_role;

-- Hard stop: no agreement signature can be saved before the 7 days are over.
CREATE OR REPLACE FUNCTION public.enforce_fa_seven_day_wait() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_delivery uuid; v_status text; v_sent timestamptz; v_earliest date;
BEGIN
  SELECT p.delivery_id INTO v_delivery FROM public.fa_packets p WHERE p.id = NEW.packet_id;
  IF v_delivery IS NULL THEN
    RAISE EXCEPTION 'The finished franchise agreement has not been sent to this prospect yet.';
  END IF;
  SELECT d.status, d.sent_at INTO v_status, v_sent FROM public.fa_deliveries d WHERE d.id = v_delivery;
  IF v_status IS DISTINCT FROM 'sent' OR v_sent IS NULL THEN
    RAISE EXCEPTION 'The finished franchise agreement has not been confirmed sent to this prospect yet.';
  END IF;
  v_earliest := public.fa_earliest_signing_date(v_sent);
  IF (NEW.signed_at AT TIME ZONE 'America/Denver')::date < v_earliest THEN
    RAISE EXCEPTION 'The franchise agreement cannot be signed before %. The prospect must have the finished agreement for 7 days.', v_earliest;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_fa_seven_day_wait() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_fa_seven_day_wait BEFORE INSERT ON public.fa_signatures
  FOR EACH ROW EXECUTE FUNCTION public.enforce_fa_seven_day_wait();