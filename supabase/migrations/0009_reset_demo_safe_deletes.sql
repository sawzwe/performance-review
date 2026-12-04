-- "Reset demo data" failed from the app with "DELETE requires a WHERE clause".
-- Supabase blocks DELETE/UPDATE without a WHERE clause for API calls (pg_safeupdate);
-- the SQL Editor doesn't, which is why the first load worked.
-- This rewrites the existing private.load_demo() in place: every bare wipe gets `where true`.
-- Calibration ratings and sign-offs are cleared by the cascade from public.cycles.
do $$
declare
  d text;
begin
  select pg_get_functiondef('private.load_demo()'::regprocedure) into d;
  d := regexp_replace(d, 'delete from (public\.\w+);', 'delete from \1 where true;', 'g');
  d := replace(d, 'update public.employees set manager_id = null;', 'update public.employees set manager_id = null where true;');
  execute d;
end $$;
