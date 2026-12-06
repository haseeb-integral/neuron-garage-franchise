CREATE OR REPLACE FUNCTION public.portal_my_agreement_signing()
RETURNS TABLE (packet_status text, my_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.status, s.status
    FROM public.fa_packets p
    JOIN public.fa_signers s ON s.packet_id = p.id AND s.role = 'franchisee'
   WHERE p.candidate_id = public.portal_candidate_id(auth.uid())
     AND p.status NOT IN ('draft', 'cancelled')
   LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.portal_my_agreement_signing() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_my_agreement_signing() TO authenticated, service_role;