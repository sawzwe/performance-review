-- After "Reset demo data", hr@example.com had no profile, so the app looped on "/".
-- The deployed private.load_demo() still gave Nattaya (E002) her old address,
-- nattaya@lotusridge.test, so the reset made a new login for that address and left
-- the demo login unlinked. 0002 in the repo already has the right address; this brings
-- the deployed function in line, then re-links the demo login. Safe to run more than once.
do $$
declare
  d text;
begin
  select pg_get_functiondef('private.load_demo()'::regprocedure) into d;
  d := replace(d, '''nattaya@lotusridge.test''', '''hr@example.com''');
  execute d;
end $$;

update public.employees set email = 'hr@example.com' where code = 'E002';

update public.profiles
set user_id = (select id from auth.users where email = 'hr@example.com')
where user_id = (select id from auth.users where email = 'nattaya@lotusridge.test')
  and not exists (select 1 from public.profiles p join auth.users u on u.id = p.user_id where u.email = 'hr@example.com');
