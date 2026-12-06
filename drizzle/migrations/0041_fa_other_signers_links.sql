ALTER TABLE public.fa_signers
  ADD COLUMN spouse_of uuid REFERENCES public.fa_signers(id) ON DELETE CASCADE,
  ADD COLUMN partnered boolean,
  ADD COLUMN invite_sent_at timestamptz,
  ADD COLUMN invite_status text CHECK (invite_status IN ('sent','blocked','failed'));
CREATE INDEX fa_signers_spouse_of_idx ON public.fa_signers (spouse_of);
COMMENT ON COLUMN public.fa_signers.spouse_of IS 'For a spouse or partner signer: the signer they are the spouse of. Empty means the spouse of the franchisee.';
COMMENT ON COLUMN public.fa_signers.partnered IS 'An extra owner''s own answer: married or has a domestic partner.';