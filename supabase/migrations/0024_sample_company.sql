-- Sample company for the demo: people only, no review history. The person trying the app
-- runs the first review cycle themselves, from the start.
--
-- 11 people: Nattaya (HR), and two teams of four: Engineering under Krit and Sales under
-- Anan. Two teams of four is the smallest setup where the fairness check can compare
-- managers (a manager is only judged with 4 or more reviews). The managers and HR have no
-- manager of their own here, so they are not reviewed themselves; edge cases (people who
-- left, new joiners, moves between teams) are handled by the app but not in this data.
--
-- The demo shortcuts from 0023 (demo_fill_goals, demo_fill_missing_reviews) still fill in
-- "everyone else", with Krit a little strict and Anan a little generous.

create or replace function private.demo_level(p_code text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_code
    when 'E011' then 4.2 when 'E012' then 3.8 when 'E013' then 2.6 when 'E015' then 3.0
    when 'E031' then 3.4 when 'E032' then 4.0 when 'E033' then 3.0 when 'E035' then 3.5
    else 3.3 end::numeric
$$;

create or replace function private.load_demo() returns void
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
begin
  -- Wipe app data (logins are kept and re-linked).
  delete from public.upward_answers where true; delete from public.peer_assignments where true;
  delete from public.calibration_signoffs where true; delete from public.calibration_ratings where true;
  delete from public.audit_log where true; delete from public.explanation_requests where true; delete from public.reminders where true;
  delete from public.results where true; delete from public.adjustments where true; delete from public.review_scores where true;
  delete from public.reviews where true; delete from public.check_ins where true; delete from public.goals where true;
  delete from public.participants where true; delete from public.cycles where true; delete from public.learning_items where true;
  delete from public.competencies where true; delete from public.profiles where true;
  update public.employees set manager_id = null where true;
  delete from public.employees where true; delete from public.departments where true;

  insert into public.departments (name) values ('People'), ('Engineering'), ('Sales');

  insert into public.employees (code, full_name, email, title, department_id, hire_date)
  select v.code, v.name, v.email, v.title, d.id, v.hire::date
  from (values
    ('E002','Nattaya Srisuk','hr@example.com','Head of People','People','2019-06-03'),
    ('E010','Krit Wongsakul','krit@lotusridge.test','Engineering Manager','Engineering','2019-02-11'),
    ('E011','Thanakorn Jaidee','thanakorn@lotusridge.test','Senior Frontend Engineer','Engineering','2021-04-19'),
    ('E012','Supansa Kittisak','supansa@lotusridge.test','Senior Backend Engineer','Engineering','2020-09-01'),
    ('E013','Pongsakorn Mahamad','pongsakorn@lotusridge.test','Backend Engineer','Engineering','2022-07-04'),
    ('E015','Chanin Siriwat','chanin@lotusridge.test','Frontend Engineer','Engineering','2023-08-21'),
    ('E030','Anan Rattanakul','anan@lotusridge.test','Sales Manager','Sales','2019-09-16'),
    ('E031','Wanida Somboon','wanida@lotusridge.test','Account Executive','Sales','2022-05-23'),
    ('E032','Korn Chaisiri','korn@lotusridge.test','Senior Account Executive','Sales','2020-11-02'),
    ('E033','Benjamas Pongpan','benjamas@lotusridge.test','Sales Development Rep','Sales','2024-01-15'),
    ('E035','Orawan Sangthong','orawan@lotusridge.test','Account Executive','Sales','2023-03-20')
  ) v(code, name, email, title, dept, hire)
  join public.departments d on d.name = v.dept;

  update public.employees e set manager_id = m.id
  from (values ('E011','E010'),('E012','E010'),('E013','E010'),('E015','E010'),
               ('E031','E030'),('E032','E030'),('E033','E030'),('E035','E030')) v(code, mgr)
  join public.employees m on m.code = v.mgr
  where e.code = v.code;

  -- Logins (created once, kept across resets).
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', e.email,
    crypt('Demo@2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', e.full_name), now(), now(), '', '', '', ''
  from public.employees e
  where not exists (select 1 from auth.users u where u.email = e.email);

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
  from auth.users u
  where (u.email like '%@lotusridge.test' or u.email = 'hr@example.com')
    and not exists (select 1 from auth.identities i where i.user_id = u.id);

  insert into public.profiles (user_id, employee_id, role)
  select u.id, e.id, coalesce(r.role, 'employee')::public.app_role
  from public.employees e
  join auth.users u on u.email = e.email
  left join (values ('E002','hr'),('E010','manager'),('E030','manager')) r(code, role) on r.code = e.code;

  insert into public.competencies (code, name, description, sort_order) values
    ('OWN','Ownership','Takes responsibility for outcomes end to end, follows through without being chased.',1),
    ('COL','Collaboration','Works well across teams, shares context, helps others succeed.',2),
    ('COM','Communication','Clear, timely updates; raises blockers early; asks the right questions up front.',3),
    ('PRB','Problem Solving','Breaks problems down, weighs trade-offs, finds practical solutions.',4),
    ('LRN','Learning & Growth','Picks up new skills and tools, shares what they learn with the team.',5);

  insert into public.learning_items (competency_id, title, format, minutes)
  select c.id, v.title, v.format, v.minutes
  from (values
    ('OWN','Driving work end to end','course',45), ('OWN','Writing a one-page plan','guide',20),
    ('COL','Working across teams','course',60), ('COL','Running a good handover','guide',15),
    ('COM','Clear written updates','course',40), ('COM','Raising blockers early','workshop',90),
    ('COM','Business English for meetings','course',60),
    ('PRB','Structured problem solving','course',75), ('PRB','Making trade-offs explicit','guide',20),
    ('LRN','AI tools for everyday work','course',60), ('LRN','Teaching what you learn','workshop',60)
  ) v(code, title, format, minutes)
  join public.competencies c on c.code = v.code;
end $fn$;
revoke execute on function private.load_demo() from public;
