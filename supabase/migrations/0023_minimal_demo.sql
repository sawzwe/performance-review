-- A smaller demo that starts where an interviewer would: last year is done and published,
-- and HR starts this year's cycle from the Next bar.
--
-- 13 people, 4 departments. The smallest company where every feature still has something
-- to show:
--   * two managers with four people each, one who rates low (Krit) and one who rates high
--     (Anan), so the fairness check has someone to flag (a flag needs 4 or more reviews);
--   * a CEO who reviews HR and the two managers;
--   * a new joiner (Kittipat, reviewed but not ranked) and someone who resigned (Arthit,
--     left out automatically);
--   * four reports per manager, so "how the team sees them" has enough answers (3+).
-- Sign in as: Nattaya (HR), Krit (manager), Thanakorn and Chanin (employees).
--
-- Demo shortcuts fill in "everyone else" so one person can run the whole year:
--   demo_fill_goals: goals and one-to-ones for people who have none yet;
--   demo_fill_missing_reviews: every missing self, peer, upward and manager review, scored
--   from each person's level, with Krit a little strict and Anan a little generous.

-- Deterministic noise in [-0.5, 0.5], so every reset tells the same story.
create or replace function private.demo_noise(p_key text) returns numeric
language sql immutable set search_path = '' as $$
  select (('x' || substr(md5(p_key), 1, 4))::bit(16)::int / 65535.0) - 0.5
$$;

-- How each person really performs (1-5), and how each manager tilts their scores.
create or replace function private.demo_level(p_code text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_code
    when 'E002' then 3.9 when 'E010' then 3.6 when 'E030' then 3.7
    when 'E011' then 4.2 when 'E012' then 3.8 when 'E013' then 2.6 when 'E015' then 3.0 when 'E016' then 3.4
    when 'E031' then 3.4 when 'E032' then 4.0 when 'E033' then 3.0 when 'E034' then 3.2
    else 3.3 end::numeric
$$;
create or replace function private.demo_tilt(p_code text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_code when 'E010' then -0.9 when 'E030' then 0.9 else 0 end::numeric
$$;
create or replace function private.demo_score(p_value numeric) returns int
language sql immutable set search_path = '' as $$
  select least(5, greatest(1, round(p_value)))::int
$$;

create or replace function private.load_demo() returns void
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
declare
  v_2024 uuid;
  v_2025 uuid;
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

  insert into public.departments (name) values ('Executive'), ('People'), ('Engineering'), ('Sales');

  insert into public.employees (code, full_name, email, title, department_id, hire_date, end_date)
  select v.code, v.name, v.email, v.title, d.id, v.hire::date, v.endd::date
  from (values
    ('E001','Somchai Prasert','somchai@lotusridge.test','Chief Executive Officer','Executive','2018-03-01',null),
    ('E002','Nattaya Srisuk','hr@example.com','Head of People','People','2019-06-03',null),
    ('E010','Krit Wongsakul','krit@lotusridge.test','Engineering Manager','Engineering','2019-02-11',null),
    ('E011','Thanakorn Jaidee','thanakorn@lotusridge.test','Senior Frontend Engineer','Engineering','2021-04-19',null),
    ('E012','Supansa Kittisak','supansa@lotusridge.test','Senior Backend Engineer','Engineering','2020-09-01',null),
    ('E013','Pongsakorn Mahamad','pongsakorn@lotusridge.test','Backend Engineer','Engineering','2022-07-04',null),
    ('E015','Chanin Siriwat','chanin@lotusridge.test','Frontend Engineer','Engineering','2023-08-21',null),
    ('E016','Arthit Phromma','arthit@lotusridge.test','DevOps Engineer','Engineering','2021-11-08','2026-09-30'),
    ('E030','Anan Rattanakul','anan@lotusridge.test','Sales Manager','Sales','2019-09-16',null),
    ('E031','Wanida Somboon','wanida@lotusridge.test','Account Executive','Sales','2022-05-23',null),
    ('E032','Korn Chaisiri','korn@lotusridge.test','Senior Account Executive','Sales','2020-11-02',null),
    ('E033','Benjamas Pongpan','benjamas@lotusridge.test','Sales Development Rep','Sales','2024-01-15',null),
    ('E034','Kittipat Wattana','kittipat@lotusridge.test','Sales Development Rep','Sales','2026-10-20',null)
  ) v(code, name, email, title, dept, hire, endd)
  join public.departments d on d.name = v.dept;

  update public.employees e set manager_id = m.id
  from (values ('E002','E001'),('E010','E001'),('E030','E001'),
               ('E011','E010'),('E012','E010'),('E013','E010'),('E015','E010'),('E016','E010'),
               ('E031','E030'),('E032','E030'),('E033','E030'),('E034','E030')) v(code, mgr)
  join public.employees m on m.code = v.mgr
  where e.code = v.code;

  -- Logins for active employees (created once, kept across resets).
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', e.email,
    crypt('Demo@2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', e.full_name), now(), now(), '', '', '', ''
  from public.employees e
  where e.end_date is null and not exists (select 1 from auth.users u where u.email = e.email);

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
  left join (values ('E001','manager'),('E002','hr'),('E010','manager'),('E030','manager')) r(code, role) on r.code = e.code
  where e.end_date is null;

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

  -- Last year, done and published: manager reviews (competencies and potential) and results,
  -- so the dashboard, profiles and growth charts have something before the new cycle starts.
  insert into public.cycles (name, period_start, period_end, review_deadline, self_deadline, status, goal_weight, published_at)
  values ('Annual Review 2025', '2025-01-01', '2025-12-31', '2025-11-28', '2025-11-21', 'published', 0.70, '2025-12-18 09:00:00+07')
  returning id into v_2025;

  insert into public.participants (cycle_id, employee_id, reviewer_id, excluded, rankable)
  select v_2025, e.id, e.manager_id, false, true
  from public.employees e
  where e.manager_id is not null and e.hire_date <= '2025-09-30';

  insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status, submitted_at, overall_comment, potential)
  select v_2025, p.employee_id, p.reviewer_id, 'manager', 'submitted', '2025-11-25 10:00:00+07',
         'A good year. Next year, take on more of the planning.',
         case when private.demo_level(e.code) >= 3.8 then 3 when private.demo_level(e.code) >= 3.0 then 2 else 1 end
  from public.participants p join public.employees e on e.id = p.employee_id
  where p.cycle_id = v_2025;

  insert into public.review_scores (review_id, competency_id, score, comment)
  select r.id, c.id, private.demo_score(private.demo_level(e.code) - 0.15 + private.demo_noise(e.code || c.code || '2025')),
         'Seen through the year.'
  from public.reviews r
  join public.employees e on e.id = r.employee_id
  cross join public.competencies c
  where r.cycle_id = v_2025;

  insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details, published_at)
  select v_2025, r.employee_id, s.avg_score,
         case when s.avg_score >= 4.5 then 5 when s.avg_score >= 3.5 then 4 when s.avg_score >= 2.5 then 3 when s.avg_score >= 1.5 then 2 else 1 end,
         true,
         jsonb_build_object(
           'summary', 'Annual review 2025.',
           'overall_comment', r.overall_comment,
           'competencies', (select jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name, 'score', x.score) order by c.sort_order)
                              from public.review_scores x join public.competencies c on c.id = x.competency_id where x.review_id = r.id)),
         '2025-12-18 09:00:00+07'
  from public.reviews r
  cross join lateral (select round(avg(x.score)::numeric, 2) as avg_score from public.review_scores x where x.review_id = r.id) s
  where r.cycle_id = v_2025;

  -- The year before: results only, so growth over the years has more than one point.
  insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight, published_at)
  values ('Annual Review 2024', '2024-01-01', '2024-12-31', '2024-11-28', 'published', 0.70, '2024-12-18 09:00:00+07')
  returning id into v_2024;
  insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details, published_at)
  select v_2024, r.employee_id, s.score,
         case when s.score >= 4.5 then 5 when s.score >= 3.5 then 4 when s.score >= 2.5 then 3 when s.score >= 1.5 then 2 else 1 end,
         true, jsonb_build_object('summary', 'Annual review 2024.'), '2024-12-18 09:00:00+07'
  from public.results r
  join public.employees e on e.id = r.employee_id
  cross join lateral (select round(least(5, greatest(1.2, r.final_score - 0.15 + private.demo_noise(e.code || '2024') * 0.5))::numeric, 2) as score) s
  where r.cycle_id = v_2025 and e.hire_date <= '2024-06-30';
end $fn$;
revoke execute on function private.load_demo() from public;

-- Demo shortcut (goal setting): agreed goals and one-to-ones for everyone who has none yet,
-- so HR can move on to reviews without playing every employee. Goal status follows each
-- person's level, so goals done tells a true story in the fairness check.
create or replace function public.demo_fill_goals(p_cycle uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int := 0;
begin
  if not private.is_hr() then
    raise exception 'Only HR can do this' using errcode = '42501';
  end if;
  if private.cycle_status_of(p_cycle) not in ('active', 'reviewing') then
    raise exception 'Goal setting is not open in this cycle';
  end if;

  with people as (
    select p.employee_id, e.code, e.title, e.manager_id, private.demo_level(e.code) as lvl,
           (select d.name from public.departments d where d.id = e.department_id) as dept
    from public.participants p join public.employees e on e.id = p.employee_id
    where p.cycle_id = p_cycle and not p.excluded
      and not exists (select 1 from public.goals g where g.cycle_id = p_cycle and g.employee_id = p.employee_id)
  ), pool as (
    select * from (values
      ('Engineering', 1, 'Ship the new review workflow UI', 'Released to all customers', 'high'),
      ('Engineering', 2, 'Cut API p95 latency', 'p95 under 300 ms', 'medium'),
      ('Engineering', 3, 'Raise automated test coverage', 'Coverage from 55% to 75%', 'low'),
      ('Sales', 1, 'Hit annual new-revenue quota', 'THB 12M new ARR', 'high'),
      ('Sales', 2, 'Book qualified meetings', '240 qualified meetings', 'medium'),
      ('Sales', 3, 'Keep CRM data clean', '95% of deals with next step and close date', 'low'),
      ('other', 1, 'Roll out the annual review process', '100% of managers trained', 'high'),
      ('other', 2, 'Grow the team''s skills', 'Every report has a learning plan', 'medium'),
      ('other', 3, 'Improve how the team plans', 'A written plan for every quarter', 'low')
    ) v(dept, n, title, metric, priority)
  ), ins as (
    insert into public.goals (cycle_id, employee_id, title, metric, weight, priority, start_date, due_date, status, progress, completed_at, approval)
    select p_cycle, pe.employee_id, po.title, po.metric, 33, po.priority, '2026-01-15', make_date(2026, 3 + po.n * 3, 28),
           g.st::public.goal_status,
           case g.st when 'done' then 100 when 'on_track' then 70 when 'at_risk' then 40 else 20 end,
           case when g.st = 'done' then make_date(2026, 3 + po.n * 3, 20) end,
           'agreed'
    from people pe
    join pool po on po.dept = case when pe.dept in ('Engineering', 'Sales') then pe.dept else 'other' end
    cross join lateral (
      select case
        when pe.lvl + private.demo_noise(pe.code || po.n) >= 3.3 then 'done'
        when pe.lvl + private.demo_noise(pe.code || po.n) >= 2.9 then 'on_track'
        when pe.lvl + private.demo_noise(pe.code || po.n) >= 2.6 then 'at_risk'
        else 'missed' end as st
    ) g
    returning employee_id
  )
  select count(distinct employee_id) into v_count from ins;

  -- A one-to-one each quarter with their manager; mood follows how the year is going.
  insert into public.check_ins (cycle_id, employee_id, author_id, held_on, mood, highlights, next_steps)
  select p_cycle, e.id, e.manager_id, d::date,
         least(5, greatest(1, round(private.demo_level(e.code) + private.demo_noise(e.code || d))::int)),
         'Went through goals and blockers.', 'Agree the next milestone.'
  from public.participants p
  join public.employees e on e.id = p.employee_id
  cross join (values ('2026-02-20'), ('2026-05-22'), ('2026-08-21'), ('2026-11-13')) q(d)
  where p.cycle_id = p_cycle and not p.excluded and e.manager_id is not null
    and not exists (select 1 from public.check_ins c where c.cycle_id = p_cycle and c.employee_id = e.id);

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'demo.fill_goals', 'cycle', p_cycle, jsonb_build_object('people', v_count));
  return v_count;
end $$;
grant execute on function public.demo_fill_goals(uuid) to authenticated;

-- Demo shortcut (reviews): complete every review still missing (self, peer, upward and
-- manager), so HR can reach the fairness check. Anything already written is kept.
-- Scores follow each person's level; Krit's manager scores sit lower and Anan's higher,
-- which is what the fairness check is there to catch.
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

-- Reset: just the small company and last year's results. Everything else happens in the demo.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_hr() then
    raise exception 'Only HR can reset the demo' using errcode = '42501';
  end if;
  perform private.load_demo();
end $$;
grant execute on function public.reset_demo() to authenticated;
