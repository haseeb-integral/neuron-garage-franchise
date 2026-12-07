-- 1. Data health functions: run as the caller (row level security applies), no anonymous access
ALTER FUNCTION public.db_health_outliers(text, integer) SECURITY INVOKER;
ALTER FUNCTION public.db_health_run_rule(text) SECURITY INVOKER;
ALTER FUNCTION public.db_health_snapshot() SECURITY INVOKER;

REVOKE EXECUTE ON FUNCTION public.db_health_outliers(text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.db_health_run_rule(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.db_health_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.db_health_outliers(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.db_health_run_rule(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.db_health_snapshot() TO authenticated, service_role;

-- "Snapshot now" runs as the signed-in manager, so managers need to write the snapshot rows
CREATE POLICY "Managers insert history" ON public.db_health_history
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'manager'::public.app_role))
           OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Managers insert incidents" ON public.db_health_incidents
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'manager'::public.app_role))
           OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Managers update incidents" ON public.db_health_incidents
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'manager'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'manager'::public.app_role))
           OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- 2. Email queue helpers: pin the search path (bodies already use pgmq.* names)
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = '';
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = '';
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = '';
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = '';

-- 3. Staff-only reads instead of "any signed-in account"
DROP POLICY "Authenticated can view seed runs" ON public.city_seed_runs;
CREATE POLICY "Staff can view seed runs" ON public.city_seed_runs
  FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

DROP POLICY "authenticated_read_breaker" ON public.apify_breaker_state;
CREATE POLICY "Staff can read breaker" ON public.apify_breaker_state
  FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

DROP POLICY "mvs_overlap read auth" ON public.mvs_city_overlap_overrides;
CREATE POLICY "mvs_overlap read staff" ON public.mvs_city_overlap_overrides
  FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- 4. Screenshots: staff only
DROP POLICY "mvs-screenshots read auth" ON storage.objects;
CREATE POLICY "mvs-screenshots read staff" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'mvs-screenshots' AND (select public.is_staff((select auth.uid()))));