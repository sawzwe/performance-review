-- Messy reality in the sample company, so the guided demo meets it instead of skipping it.
-- Four people the app's own rules handle when a cycle is created:
--   Sam Rivera left in June                  -> excluded, not reviewed ("resigned")
--   Mia Wong joined in October               -> reviewed but not ranked ("new joiner")
--   Paul Fischer (Partnerships) left in Sept -> his report Nora Hayes has no reviewer;
--                                               reviews can't start until HR assigns one
-- And one person who doesn't do their part: the demo fill leaves Sarah's review of Mia
-- unwritten, so HR has to close it without a review (with a reason) before the fairness check.
-- demo_state gains noReviewer and lateOpen for the guide.

create or replace function private.demo_level(p_code text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_code
    when 'E011' then 4.2 when 'E012' then 3.8 when 'E013' then 2.6 when 'E015' then 3.0
    when 'E031' then 3.4 when 'E032' then 4.0 when 'E033' then 3.0 when 'E035' then 3.5
    when 'E034' then 3.2 when 'E036' then 3.6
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

  insert into public.employees (code, full_name, email, title, department_id, hire_date, end_date)
  select v.code, v.name, v.email, v.title, d.id, v.hire::date, v.left_on::date
  from (values
    ('E002','Hannah Reed','hr@example.com','Head of People','People','2019-06-03',null),
    ('E010','Daniel Moore','daniel@ridgeco.test','Engineering Manager','Engineering','2019-02-11',null),
    ('E011','Tom Baker','tom@ridgeco.test','Senior Frontend Engineer','Engineering','2021-04-19',null),
    ('E012','Lucy Grant','lucy@ridgeco.test','Senior Backend Engineer','Engineering','2020-09-01',null),
    ('E013','Ryan Cole','ryan@ridgeco.test','Backend Engineer','Engineering','2022-07-04',null),
    ('E015','Ben Carter','ben@ridgeco.test','Frontend Engineer','Engineering','2023-08-21',null),
    ('E030','Sarah Mitchell','sarah@ridgeco.test','Sales Manager','Sales','2019-09-16',null),
    ('E031','Emma Hughes','emma@ridgeco.test','Account Executive','Sales','2022-05-23',null),
    ('E032','Jack Turner','jack@ridgeco.test','Senior Account Executive','Sales','2020-11-02',null),
    ('E033','Olivia Price','olivia@ridgeco.test','Sales Development Rep','Sales','2024-01-15',null),
    ('E035','Chloe Evans','chloe@ridgeco.test','Account Executive','Sales','2023-03-20',null),
    -- Messy reality, handled by the app's own rules when a cycle is created:
    ('E014','Sam Rivera','sam@ridgeco.test','Backend Engineer','Engineering','2022-03-01','2026-06-30'),       -- left in June: not reviewed
    ('E034','Mia Wong','mia@ridgeco.test','Account Executive','Sales','2026-10-12',null),                    -- joined in October: reviewed, not ranked
    ('E037','Paul Fischer','paul@ridgeco.test','Partnerships Lead','Sales','2020-01-06','2026-09-30'),       -- left in September
    ('E036','Nora Hayes','nora@ridgeco.test','Partnerships Manager','Sales','2023-05-08',null)               -- Paul's report: no reviewer until HR assigns one
  ) v(code, name, email, title, dept, hire, left_on)
  join public.departments d on d.name = v.dept;

  update public.employees e set manager_id = m.id
  from (values ('E011','E010'),('E012','E010'),('E013','E010'),('E015','E010'),
               ('E031','E030'),('E032','E030'),('E033','E030'),('E035','E030'),
               ('E014','E010'),('E034','E030'),('E036','E037')) v(code, mgr)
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
  where (u.email like '%@ridgeco.test' or u.email = 'hr@example.com')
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

create or replace function public.demo_fill_missing_reviews(p_cycle uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_count int := 0;
  r record;
  v_reviewer uuid;
  v_review uuid;
  v_lvl numeric;
  v_tilt numeric;
begin
  if not private.is_hr() then
    raise exception 'Only HR can do this' using errcode = '42501';
  end if;
  if private.cycle_status_of(p_cycle) <> 'reviewing' then
    raise exception 'Reviews are not open in this cycle';
  end if;

  -- People with no (active) reviewer get the skip-level manager.
  for r in
    select p.id, p.reviewer_id from public.participants p
    left join public.employees rv on rv.id = p.reviewer_id
    where p.cycle_id = p_cycle and not p.excluded
      and (p.reviewer_id is null or (rv.end_date is not null and rv.end_date <= current_date))
  loop
    select coalesce(
      (select m.id from public.employees rv2 join public.employees m on m.id = rv2.manager_id
        where rv2.id = r.reviewer_id and (m.end_date is null or m.end_date > current_date)),
      (select e.id from public.employees e where e.manager_id is null
        and (e.end_date is null or e.end_date > current_date) order by e.hire_date limit 1)
    ) into v_reviewer;
    update public.participants set reviewer_id = v_reviewer,
           note = coalesce(note, 'Reassigned to the skip-level manager (demo).')
     where id = r.id;
  end loop;

  -- Self reviews: people tend to rate themselves a little higher.
  for r in
    select p.employee_id, e.code from public.participants p join public.employees e on e.id = p.employee_id
    where p.cycle_id = p_cycle and not p.excluded
      and not exists (select 1 from public.reviews x where x.cycle_id = p_cycle and x.employee_id = p.employee_id and x.kind = 'self' and x.status = 'submitted')
  loop
    select id into v_review from public.reviews where cycle_id = p_cycle and employee_id = r.employee_id and kind = 'self';
    if v_review is null then
      insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status)
      values (p_cycle, r.employee_id, r.employee_id, 'self', 'draft') returning id into v_review;
    end if;
    v_lvl := private.demo_level(r.code) + 0.3;
    insert into public.review_scores (review_id, goal_id, score, comment)
    select v_review, g.id, private.demo_score(case g.status when 'done' then 4.3 when 'on_track' then 3.4 else 2.6 end), 'My view of this goal.'
    from public.goals g where g.cycle_id = p_cycle and g.employee_id = r.employee_id and g.approval = 'agreed'
      and not exists (select 1 from public.review_scores s where s.review_id = v_review and s.goal_id = g.id);
    insert into public.review_scores (review_id, competency_id, score, comment)
    select v_review, c.id, private.demo_score(v_lvl + private.demo_noise(r.code || c.code || 'self')), 'How I see it.'
    from public.competencies c
    where not exists (select 1 from public.review_scores s where s.review_id = v_review and s.competency_id = c.id);
    update public.reviews set status = 'submitted', submitted_at = now(),
           overall_comment = coalesce(overall_comment, 'I delivered my main goals and learned a lot this year.')
     where id = v_review;
    v_count := v_count + 1;
    v_review := null;
  end loop;

  -- Peer reviews: competencies only, close to the person's level.
  for r in
    select a.employee_id, a.peer_id, e.code from public.peer_assignments a join public.employees e on e.id = a.employee_id
    where a.cycle_id = p_cycle
      and not exists (select 1 from public.reviews x where x.cycle_id = p_cycle and x.employee_id = a.employee_id and x.reviewer_id = a.peer_id and x.kind = 'peer' and x.status = 'submitted')
  loop
    select id into v_review from public.reviews where cycle_id = p_cycle and employee_id = r.employee_id and reviewer_id = r.peer_id and kind = 'peer';
    if v_review is null then
      insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status)
      values (p_cycle, r.employee_id, r.peer_id, 'peer', 'draft') returning id into v_review;
    end if;
    insert into public.review_scores (review_id, competency_id, score, comment)
    select v_review, c.id, private.demo_score(private.demo_level(r.code) + private.demo_noise(r.code || c.code || r.peer_id::text)), 'From working together.'
    from public.competencies c
    where not exists (select 1 from public.review_scores s where s.review_id = v_review and s.competency_id = c.id);
    update public.reviews set status = 'submitted', submitted_at = now(),
           overall_comment = coalesce(overall_comment, 'Good to work with.')
     where id = v_review;
    v_count := v_count + 1;
    v_review := null;
  end loop;

  -- Upward reviews: each report answers the 5 questions about their manager.
  for r in
    select p.employee_id as reviewer, e.manager_id as manager, m.code as mcode
    from public.participants p join public.employees e on e.id = p.employee_id join public.employees m on m.id = e.manager_id
    where p.cycle_id = p_cycle and not p.excluded and (m.end_date is null or m.end_date > current_date)
      and not exists (select 1 from public.reviews x where x.cycle_id = p_cycle and x.employee_id = e.manager_id and x.reviewer_id = p.employee_id and x.kind = 'upward' and x.status = 'submitted')
  loop
    select id into v_review from public.reviews where cycle_id = p_cycle and employee_id = r.manager and reviewer_id = r.reviewer and kind = 'upward';
    if v_review is null then
      insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status)
      values (p_cycle, r.manager, r.reviewer, 'upward', 'draft') returning id into v_review;
    end if;
    delete from public.upward_answers where review_id = v_review;
    insert into public.upward_answers (review_id, item, score, comment)
    select v_review, i.item,
           private.demo_score(i.base + private.demo_noise(r.mcode || i.item || r.reviewer::text)),
           case when private.demo_score(i.base + private.demo_noise(r.mcode || i.item || r.reviewer::text)) in (1, 5) then 'An example from this year.' end
    from (select item, case r.mcode
            when 'E010' then case item when 'goals' then 2.2 when 'support' then 3.9 when 'feedback' then 4.2 when 'fair' then 3.0 else 2.4 end
            when 'E030' then case item when 'goals' then 3.6 when 'support' then 4.1 when 'feedback' then 2.9 when 'fair' then 3.8 else 4.4 end
            else 3.6 end as base
          from unnest(array['goals', 'support', 'feedback', 'fair', 'open']) item) i;
    update public.reviews set status = 'submitted', submitted_at = now(),
           overall_comment = coalesce(overall_comment, 'Thanks for the year.')
     where id = v_review;
    v_count := v_count + 1;
    v_review := null;
  end loop;

  -- Manager reviews: goals from their status, competencies from the person's level, both
  -- shifted by the manager's tilt; potential from the level.
  for r in
    select p.employee_id, p.reviewer_id, e.code, rv.code as rcode from public.participants p
    join public.employees e on e.id = p.employee_id join public.employees rv on rv.id = p.reviewer_id
    where p.cycle_id = p_cycle and not p.excluded and p.reviewer_id is not null
      -- Messy reality on purpose: Sarah never gets to Mia's review (Mia joined in October).
      and e.code <> 'E034'
      and not exists (select 1 from public.reviews x where x.cycle_id = p_cycle and x.employee_id = p.employee_id
                        and x.reviewer_id = p.reviewer_id and x.kind = 'manager' and x.status = 'submitted')
  loop
    select id into v_review from public.reviews
     where cycle_id = p_cycle and employee_id = r.employee_id and reviewer_id = r.reviewer_id and kind = 'manager';
    if v_review is null then
      insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status)
      values (p_cycle, r.employee_id, r.reviewer_id, 'manager', 'draft') returning id into v_review;
    end if;
    v_lvl := private.demo_level(r.code);
    v_tilt := private.demo_tilt(r.rcode);
    insert into public.review_scores (review_id, goal_id, score, comment)
    select v_review, g.id,
           private.demo_score((case g.status when 'done' then 4.1 when 'on_track' then 3.2 when 'at_risk' then 2.6 else 2.0 end) + v_tilt),
           'Scored against the agreed measure.'
    from public.goals g where g.cycle_id = p_cycle and g.employee_id = r.employee_id and g.approval = 'agreed'
      and not exists (select 1 from public.review_scores s where s.review_id = v_review and s.goal_id = g.id);
    insert into public.review_scores (review_id, competency_id, score, comment)
    select v_review, c.id, private.demo_score(v_lvl + v_tilt + private.demo_noise(r.code || c.code || 'mgr')), 'Seen through the year.'
    from public.competencies c
    where not exists (select 1 from public.review_scores s where s.review_id = v_review and s.competency_id = c.id);
    update public.reviews
       set status = 'submitted', submitted_at = now(),
           potential = coalesce(potential, case when v_lvl >= 3.8 then 3 when v_lvl >= 3.0 then 2 else 1 end),
           overall_comment = coalesce(overall_comment, 'A clear picture of the year; we agreed what to focus on next.')
     where id = v_review;
    v_count := v_count + 1;
    v_review := null;
  end loop;

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'demo.fill_reviews', 'cycle', p_cycle, jsonb_build_object('reviews', v_count));
  return v_count;
end $$;
grant execute on function public.demo_fill_missing_reviews(uuid) to authenticated;

create or replace function public.demo_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  with cur as (
    select id, status from public.cycles
    order by case when status not in ('published', 'draft') then 0 when status = 'draft' then 1 else 2 end,
             period_end desc, created_at desc
    limit 1
  ),
  tk as (select id from public.employees where code = 'E011'),
  kr as (select id from public.employees where code = 'E010'),
  mia as (select id from public.employees where code = 'E034'),
  inc as (select p.* from public.participants p where p.cycle_id = (select id from cur) and not p.excluded)
  select jsonb_build_object(
    'status', (select status from cur),
    'tkId', (select id from tk),
    'tkProposed', (select count(*) from public.goals g where g.cycle_id = (select id from cur) and g.employee_id = (select id from tk) and g.approval = 'proposed'),
    'tkAgreed', (select count(*) from public.goals g where g.cycle_id = (select id from cur) and g.employee_id = (select id from tk) and g.approval = 'agreed'),
    'withGoals', (select count(distinct g.employee_id) from public.goals g join inc on inc.employee_id = g.employee_id where g.cycle_id = (select id from cur) and g.approval = 'agreed'),
    'included', (select count(*) from inc),
    'noReviewer', (select count(*) from inc where inc.reviewer_id is null),
    'tkSelf', exists (select 1 from public.reviews r where r.cycle_id = (select id from cur) and r.employee_id = (select id from tk) and r.kind = 'self' and r.status = 'submitted'),
    'kritReviewedTk', exists (select 1 from public.reviews r where r.cycle_id = (select id from cur) and r.employee_id = (select id from tk) and r.reviewer_id = (select id from kr) and r.kind = 'manager' and r.status = 'submitted'),
    'missing', (select count(*) from inc where not exists (
                  select 1 from public.reviews r where r.cycle_id = inc.cycle_id and r.employee_id = inc.employee_id
                    and r.reviewer_id = inc.reviewer_id and r.kind = 'manager' and r.status = 'submitted')),
    'lateOpen', exists (select 1 from inc where inc.employee_id = (select id from mia) and not exists (
                  select 1 from public.reviews r where r.cycle_id = inc.cycle_id and r.employee_id = inc.employee_id
                    and r.reviewer_id = inc.reviewer_id and r.kind = 'manager' and r.status = 'submitted')),
    'signers', (select count(distinct inc.reviewer_id) from inc where inc.reviewer_id is not null),
    'signed', (select count(*) from public.calibration_signoffs s where s.cycle_id = (select id from cur)),
    'kritSigned', exists (select 1 from public.calibration_signoffs s where s.cycle_id = (select id from cur) and s.manager_id = (select id from kr))
  )
$$;
grant execute on function public.demo_state() to authenticated;
