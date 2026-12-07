CREATE OR REPLACE FUNCTION public.record_fdd_email_outcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE s public.fdd_email_sends; sent_time timestamptz:=now(); signed_receipt boolean;
BEGIN
 IF NEW.template_name<>'fdd-delivery' THEN RETURN NEW; END IF;
 SELECT * INTO s FROM public.fdd_email_sends WHERE id::text=NEW.message_id::text FOR UPDATE;
 IF s.id IS NULL OR s.sent_at IS NOT NULL THEN RETURN NEW; END IF;
 IF NEW.status='sent' THEN
  SELECT EXISTS(SELECT 1 FROM public.candidate_portal_signatures WHERE candidate_id=s.candidate_id AND form_key='item23') INTO signed_receipt;
  INSERT INTO public.candidate_compliance(candidate_id,fdd_sent_at,fdd_file_id) VALUES(s.candidate_id,sent_time,s.fdd_file_id)
  ON CONFLICT(candidate_id) DO UPDATE SET
   fdd_sent_at=COALESCE(candidate_compliance.fdd_sent_at,EXCLUDED.fdd_sent_at),
   fdd_file_id=CASE WHEN signed_receipt THEN COALESCE(candidate_compliance.fdd_file_id,EXCLUDED.fdd_file_id) ELSE EXCLUDED.fdd_file_id END;
  INSERT INTO public.fdd_delivery_events(candidate_id,fdd_file_id,event,at,actor_id,actor_email,meta)
  VALUES(s.candidate_id,s.fdd_file_id,'emailed',sent_time,s.actor_id,s.actor_email,jsonb_build_object('send_id',s.id,'message_id',s.id,'recipient_email',s.recipient_email,'file_name',s.file_name,'issuance_date',s.issuance_date,'file_sha256',s.file_sha256,'method','secure_link','provider_accepted',true));
  UPDATE public.fdd_email_sends SET status='sent',sent_at=sent_time,error_message=NULL WHERE id=s.id;
 ELSIF NEW.status IN ('dlq','suppressed') THEN
  UPDATE public.fdd_email_sends SET status=CASE WHEN NEW.status='suppressed' THEN 'suppressed' ELSE 'failed' END,error_message=NEW.error_message WHERE id=s.id;
 END IF;
 RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.log_fdd_emailed(_candidate_id uuid, _fdd_file_id uuid, _sent_at timestamp with time zone)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff only'; END IF;
  IF NOT EXISTS (SELECT 1 FROM portal_step_files WHERE id=_fdd_file_id AND is_fdd) THEN RAISE EXCEPTION 'Not an FDD version'; END IF;
  INSERT INTO candidate_compliance(candidate_id, fdd_sent_at, fdd_file_id) VALUES (_candidate_id, _sent_at, _fdd_file_id)
    ON CONFLICT (candidate_id) DO UPDATE SET
      fdd_sent_at = COALESCE(candidate_compliance.fdd_sent_at, EXCLUDED.fdd_sent_at),
      fdd_file_id = EXCLUDED.fdd_file_id;
  INSERT INTO fdd_delivery_events(candidate_id, fdd_file_id, event, at, actor_id, actor_email, meta)
  VALUES (_candidate_id, _fdd_file_id, 'emailed', now(), auth.uid(), (SELECT email FROM auth.users WHERE id = auth.uid()),
    jsonb_build_object('sent_date', _sent_at));
END
$function$;

WITH first_events AS (
  SELECT candidate_id, MIN(COALESCE((meta->>'sent_date')::timestamptz, at)) AS first_at
  FROM public.fdd_delivery_events
  WHERE event = 'emailed'
  GROUP BY candidate_id
), first_sends AS (
  SELECT candidate_id, MIN(sent_at) AS first_at
  FROM public.fdd_email_sends
  WHERE status = 'sent' AND sent_at IS NOT NULL
  GROUP BY candidate_id
), firsts AS (
  SELECT COALESCE(e.candidate_id, s.candidate_id) AS candidate_id,
         LEAST(e.first_at, s.first_at) AS first_at
  FROM first_events e
  FULL JOIN first_sends s ON s.candidate_id = e.candidate_id
)
UPDATE public.candidate_compliance c
SET fdd_sent_at = f.first_at
FROM firsts f
WHERE f.candidate_id = c.candidate_id
  AND f.first_at IS NOT NULL
  AND (c.fdd_sent_at IS NULL OR f.first_at < c.fdd_sent_at);

-- Exercise the real triggers and functions on the test prospect. The forced
-- exception rolls back only this self-check's rows; the rule changes stay.
DO $check$
DECLARE
  v_candidate uuid := '8c664e96-3ec7-4445-abbd-da81e36ad02a';
  v_actor uuid;
  v_file uuid;
  v_other_file uuid;
  v_recipient text;
  v_first timestamptz;
  v_send uuid;
BEGIN
  SELECT ur.user_id INTO v_actor FROM public.user_roles ur WHERE ur.role = 'admin' ORDER BY ur.created_at LIMIT 1;
  SELECT c.fdd_file_id, ca.email INTO v_file, v_recipient
  FROM public.candidate_compliance c JOIN public.candidates ca ON ca.id = c.candidate_id
  WHERE c.candidate_id = v_candidate;
  SELECT f.id INTO v_other_file FROM public.portal_step_files f
  WHERE f.is_fdd AND f.id <> v_file ORDER BY f.created_at LIMIT 1;
  IF v_actor IS NULL OR v_file IS NULL OR v_other_file IS NULL OR v_recipient IS NULL THEN
    RAISE EXCEPTION 'FDD first-send self-check could not find its test records';
  END IF;

  BEGIN
    UPDATE public.candidate_compliance SET fdd_sent_at = NULL WHERE candidate_id = v_candidate;

    -- First confirmed send fills an empty date.
    v_send := gen_random_uuid();
    INSERT INTO public.fdd_email_sends (id,candidate_id,fdd_file_id,recipient_email,actor_id,file_name,issuance_date,file_sha256)
    SELECT v_send,v_candidate,id,v_recipient,v_actor,file_name,fdd_issuance_date,file_sha256 FROM public.portal_step_files WHERE id=v_file;
    INSERT INTO public.email_send_log(message_id,template_name,recipient_email,status) VALUES (v_send::text,'fdd-delivery',v_recipient,'sent');
    SELECT fdd_sent_at INTO v_first FROM public.candidate_compliance WHERE candidate_id=v_candidate;
    IF v_first IS NULL THEN RAISE EXCEPTION 'First confirmed FDD send did not set the date'; END IF;

    -- A same-version resend keeps the first date.
    v_send := gen_random_uuid();
    INSERT INTO public.fdd_email_sends (id,candidate_id,fdd_file_id,recipient_email,actor_id,file_name,issuance_date,file_sha256)
    SELECT v_send,v_candidate,id,v_recipient,v_actor,file_name,fdd_issuance_date,file_sha256 FROM public.portal_step_files WHERE id=v_file;
    INSERT INTO public.email_send_log(message_id,template_name,recipient_email,status) VALUES (v_send::text,'fdd-delivery',v_recipient,'sent');
    IF (SELECT fdd_sent_at FROM public.candidate_compliance WHERE candidate_id=v_candidate) IS DISTINCT FROM v_first THEN
      RAISE EXCEPTION 'Same-version FDD resend moved the first date';
    END IF;

    -- A different version also keeps the first date.
    v_send := gen_random_uuid();
    INSERT INTO public.fdd_email_sends (id,candidate_id,fdd_file_id,recipient_email,actor_id,file_name,issuance_date,file_sha256)
    SELECT v_send,v_candidate,id,v_recipient,v_actor,file_name,fdd_issuance_date,file_sha256 FROM public.portal_step_files WHERE id=v_other_file;
    INSERT INTO public.email_send_log(message_id,template_name,recipient_email,status) VALUES (v_send::text,'fdd-delivery',v_recipient,'sent');
    IF (SELECT fdd_sent_at FROM public.candidate_compliance WHERE candidate_id=v_candidate) IS DISTINCT FROM v_first THEN
      RAISE EXCEPTION 'Different-version FDD send moved the first date';
    END IF;

    -- A failed send adds no date and does not move the saved one.
    v_send := gen_random_uuid();
    INSERT INTO public.fdd_email_sends (id,candidate_id,fdd_file_id,recipient_email,actor_id,file_name,issuance_date,file_sha256)
    SELECT v_send,v_candidate,id,v_recipient,v_actor,file_name,fdd_issuance_date,file_sha256 FROM public.portal_step_files WHERE id=v_file;
    INSERT INTO public.email_send_log(message_id,template_name,recipient_email,status,error_message) VALUES (v_send::text,'fdd-delivery',v_recipient,'dlq','self-check only');
    IF (SELECT fdd_sent_at FROM public.candidate_compliance WHERE candidate_id=v_candidate) IS DISTINCT FROM v_first THEN
      RAISE EXCEPTION 'Failed FDD send moved the first date';
    END IF;

    -- Staff delivery logging adds history without replacing the first date.
    PERFORM set_config('request.jwt.claim.sub', v_actor::text, true);
    PERFORM public.log_fdd_emailed(v_candidate, v_other_file, v_first - interval '5 days');
    IF (SELECT fdd_sent_at FROM public.candidate_compliance WHERE candidate_id=v_candidate) IS DISTINCT FROM v_first THEN
      RAISE EXCEPTION 'Staff FDD logging moved the first date';
    END IF;

    RAISE EXCEPTION 'FDD_FIRST_SEND_SELF_CHECK_ROLLBACK';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'FDD_FIRST_SEND_SELF_CHECK_ROLLBACK' THEN RAISE; END IF;
  END;
END
$check$;