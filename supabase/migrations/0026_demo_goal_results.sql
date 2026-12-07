-- Demo: "add goals for everyone else" also plays out the year for goals that were
-- already agreed (Thanakorn's own goal in the guide), so no reviewed goal is left
-- "Not started". Same function as 0023 plus the update at the top.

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

  -- The year passes: goals people set and agreed themselves (in the demo, Thanakorn's)
  -- get a result too, following the same level as everyone else. Without this his only
  -- goal would still read "Not started" when his review comes in.
  update public.goals g
  set status = s.st::public.goal_status,
      progress = case s.st when 'done' then 100 when 'on_track' then 70 when 'at_risk' then 40 else 20 end,
      completed_at = case when s.st = 'done' then least(g.due_date, date '2026-11-20') end
  from (
    select g2.id,
      case
        when private.demo_level(e.code) + private.demo_noise(e.code || g2.title) >= 3.3 then 'done'
        when private.demo_level(e.code) + private.demo_noise(e.code || g2.title) >= 2.9 then 'on_track'
        when private.demo_level(e.code) + private.demo_noise(e.code || g2.title) >= 2.6 then 'at_risk'
        else 'missed' end as st
    from public.goals g2 join public.employees e on e.id = g2.employee_id
    where g2.cycle_id = p_cycle and g2.approval = 'agreed' and g2.status = 'not_started'
  ) s
  where g.id = s.id;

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
