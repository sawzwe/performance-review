-- Phase 1: one demo login. Moves the HR demo account (Nattaya Srisuk, Head of People)
-- from nattaya@lotusridge.test to the reserved demo address hr@example.com.
-- Password stays Demo@2026. Safe to run more than once.

update public.employees set email = 'hr@example.com' where code = 'E002';

update auth.users
set email = 'hr@example.com',
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('email', 'hr@example.com'),
    updated_at = now()
where email = 'nattaya@lotusridge.test'
  and not exists (select 1 from auth.users where email = 'hr@example.com');

update auth.identities
set identity_data = identity_data || jsonb_build_object('email', 'hr@example.com'),
    updated_at = now()
where provider = 'email'
  and user_id = (select id from auth.users where email = 'hr@example.com');

-- Check: should return one row, role 'hr'.
select u.email, p.role, e.full_name
from auth.users u
join public.profiles p on p.user_id = u.id
join public.employees e on e.id = p.employee_id
where u.email = 'hr@example.com';
