CREATE TABLE public.fa_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_label text NOT NULL,
  file_name text NOT NULL,
  bucket_path text NOT NULL UNIQUE,
  file_sha256 text NOT NULL,
  page_count integer NOT NULL,
  size_bytes integer,
  signature_fields jsonb,
  is_active boolean NOT NULL DEFAULT true,
  uploaded_by uuid,
  uploaded_by_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz
);
GRANT SELECT ON public.fa_templates TO authenticated;
GRANT ALL ON public.fa_templates TO service_role;
ALTER TABLE public.fa_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read agreement versions" ON public.fa_templates FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

CREATE TABLE public.fa_packets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES public.fa_templates(id),
  template_sha256 text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','sent','awaiting_others','awaiting_countersign','completed','cancelled')),
  geographic_area text NOT NULL DEFAULT '',
  entity jsonb NOT NULL DEFAULT '{}'::jsonb,
  exhibit_c jsonb NOT NULL DEFAULT '{}'::jsonb,
  prepared_by uuid,
  prepared_by_email text,
  sent_at timestamptz,
  sent_by_email text,
  cancelled_at timestamptz,
  cancelled_by_email text,
  cancel_reason text,
  countersigned_at timestamptz,
  completed_at timestamptz,
  final_pdf_path text,
  final_pdf_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX fa_packets_one_open_per_candidate ON public.fa_packets (candidate_id) WHERE status <> 'cancelled';
CREATE INDEX fa_packets_candidate_idx ON public.fa_packets (candidate_id, created_at DESC);
CREATE INDEX fa_packets_template_idx ON public.fa_packets (template_id);
GRANT SELECT ON public.fa_packets TO authenticated;
GRANT ALL ON public.fa_packets TO service_role;
ALTER TABLE public.fa_packets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read agreement signings" ON public.fa_packets FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));
CREATE TRIGGER trg_fa_packets_updated_at BEFORE UPDATE ON public.fa_packets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.fa_signers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  packet_id uuid NOT NULL REFERENCES public.fa_packets(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('franchisee','owner','spouse','franchisor')),
  name text NOT NULL,
  email text NOT NULL,
  title text,
  token_hash text UNIQUE,
  token_expires_at timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','viewed','signed')),
  first_viewed_at timestamptz,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fa_signers_packet_idx ON public.fa_signers (packet_id);
GRANT SELECT ON public.fa_signers TO authenticated;
GRANT ALL ON public.fa_signers TO service_role;
ALTER TABLE public.fa_signers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read agreement signers" ON public.fa_signers FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- Append-only: no role is granted UPDATE or DELETE.
CREATE TABLE public.fa_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  packet_id uuid NOT NULL REFERENCES public.fa_packets(id) ON DELETE CASCADE,
  signer_id uuid NOT NULL REFERENCES public.fa_signers(id) ON DELETE CASCADE,
  component text NOT NULL CHECK (component IN ('signature_page','exhibit_a','exhibit_b','exhibit_c','exhibit_d')),
  signer_name text NOT NULL,
  signer_title text,
  signed_text text NOT NULL,
  fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  esign_consent_text text NOT NULL,
  esign_consent_version text NOT NULL,
  esign_consent_at timestamptz NOT NULL,
  document_sha256 text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  email text NOT NULL,
  ip text,
  user_agent text,
  UNIQUE (signer_id, component)
);
CREATE INDEX fa_signatures_packet_idx ON public.fa_signatures (packet_id);
GRANT SELECT ON public.fa_signatures TO authenticated;
GRANT SELECT, INSERT ON public.fa_signatures TO service_role;
ALTER TABLE public.fa_signatures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read agreement signatures" ON public.fa_signatures FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

CREATE TABLE public.fa_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES public.candidates(id) ON DELETE CASCADE,
  packet_id uuid REFERENCES public.fa_packets(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.fa_templates(id),
  signer_id uuid REFERENCES public.fa_signers(id) ON DELETE CASCADE,
  event text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  actor_email text,
  ip text,
  user_agent text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX fa_events_packet_idx ON public.fa_events (packet_id, at);
CREATE INDEX fa_events_candidate_idx ON public.fa_events (candidate_id, at);
CREATE INDEX fa_events_template_idx ON public.fa_events (template_id);
CREATE INDEX fa_events_signer_idx ON public.fa_events (signer_id);
GRANT SELECT ON public.fa_events TO authenticated;
GRANT SELECT, INSERT ON public.fa_events TO service_role;
ALTER TABLE public.fa_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read agreement events" ON public.fa_events FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

CREATE POLICY "staff read franchise agreements" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'franchise-agreements' AND (select public.is_staff((select auth.uid()))));
CREATE POLICY "staff upload agreement versions" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'franchise-agreements' AND name LIKE 'templates/%' AND (select public.is_staff((select auth.uid()))));