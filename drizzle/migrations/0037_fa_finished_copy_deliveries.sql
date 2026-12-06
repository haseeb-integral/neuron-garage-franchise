CREATE TABLE public.fa_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES public.fa_templates(id),
  template_sha256 text NOT NULL,
  geographic_area text NOT NULL,
  bucket_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  file_sha256 text NOT NULL,
  page_count integer NOT NULL,
  size_bytes integer,
  status text NOT NULL DEFAULT 'prepared' CHECK (status IN ('prepared','queued','sent','failed')),
  fdd_send_id uuid REFERENCES public.fdd_email_sends(id) ON DELETE SET NULL,
  recipient_email text,
  prepared_by uuid,
  prepared_by_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  error_message text
);
CREATE INDEX fa_deliveries_candidate_idx ON public.fa_deliveries (candidate_id, created_at DESC);
CREATE INDEX fa_deliveries_template_idx ON public.fa_deliveries (template_id);
CREATE INDEX fa_deliveries_send_idx ON public.fa_deliveries (fdd_send_id);
GRANT SELECT ON public.fa_deliveries TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fa_deliveries TO service_role;
ALTER TABLE public.fa_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read finished agreement copies" ON public.fa_deliveries FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- When the FDD email that carries the finished agreement link is confirmed, record the outcome.
-- Errors here never block the FDD's own send record.
CREATE OR REPLACE FUNCTION public.record_fa_delivery_outcome() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.fa_deliveries;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  BEGIN
    IF NEW.status = 'sent' THEN
      FOR d IN
        UPDATE public.fa_deliveries
           SET status = 'sent', sent_at = COALESCE(NEW.sent_at, now()), error_message = NULL
         WHERE fdd_send_id = NEW.id AND status = 'queued'
        RETURNING *
      LOOP
        INSERT INTO public.fa_events (candidate_id, template_id, event, at, actor_id, actor_email, meta)
        VALUES (d.candidate_id, d.template_id, 'finished_copy_emailed', d.sent_at, NEW.actor_id, NEW.actor_email,
          jsonb_build_object('delivery_id', d.id, 'send_id', NEW.id, 'recipient_email', NEW.recipient_email,
            'file_name', d.file_name, 'file_sha256', d.file_sha256, 'template_sha256', d.template_sha256,
            'geographic_area', d.geographic_area, 'method', 'secure_link', 'provider_accepted', true));
      END LOOP;
    ELSIF NEW.status IN ('failed', 'suppressed') THEN
      UPDATE public.fa_deliveries
         SET status = 'failed', error_message = COALESCE(NEW.error_message, 'The email was not sent.')
       WHERE fdd_send_id = NEW.id AND status = 'queued';
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'record_fa_delivery_outcome failed: %', SQLERRM;
  END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_fa_delivery_outcome() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER record_fa_delivery_outcome AFTER UPDATE OF status ON public.fdd_email_sends
  FOR EACH ROW EXECUTE FUNCTION public.record_fa_delivery_outcome();