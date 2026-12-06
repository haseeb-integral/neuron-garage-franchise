ALTER TABLE public.fa_signers
  ADD COLUMN copy_token_hash text UNIQUE,
  ADD COLUMN copy_token_expires_at timestamptz,
  ADD COLUMN copy_sent_at timestamptz,
  ADD COLUMN copy_status text CHECK (copy_status IN ('sent','blocked','failed'));

COMMENT ON COLUMN public.fa_signers.copy_token_hash IS 'Hash of the private link secret for downloading the fully signed agreement. The secret itself is never stored.';

-- Only one person can countersign a signing for Neuron Garage.
CREATE UNIQUE INDEX fa_signers_one_franchisor ON public.fa_signers (packet_id) WHERE role = 'franchisor';