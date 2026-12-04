-- Demo helpers (the app only offers them when NEXT_PUBLIC_DEMO_MODE=true).
-- The demo data has missing reviews on purpose; these let HR reach calibration quickly
-- without clicking through every manager. HR only. Everything they do is logged.

-- Fill the gaps so calibration can start:
--   1. people whose reviewer is missing or has left get the skip-level manager
--      (the old reviewer's manager, else the top of the company);
--   2. every missing manager review is completed: items the manager already scored keep
--      their score, the rest are scored from the goal status (done 4, open 3, blocked/missed 2)
--      and competencies at 3. Comments say they were filled for the demo.
create or replace function public.demo_fill_missing_reviews(p_cycle uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_count int := 0;
  r record;
  v_reviewer uuid;
  v_review uuid;
begin
  if not private.is_hr() then
    raise exception 'Only HR can do this' using errcode = '42501';
  end if;
  if private.cycle_status_of(p_cycle) <> 'reviewing' then
    raise exception 'Reviews are not open in this cycle';
  end if;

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
    update public.participants
       set reviewer_id = v_reviewer,
           note = coalesce(note, 'Reassigned to the skip-level manager (demo).')
     where id = r.id;
  end loop;

  for r in
    select p.employee_id, p.reviewer_id from public.participants p
    where p.cycle_id = p_cycle and not p.excluded and p.reviewer_id is not null
      and not exists (select 1 from public.reviews x
                      where x.cycle_id = p.cycle_id and x.employee_id = p.employee_id
                        and x.reviewer_id = p.reviewer_id and x.kind = 'manager' and x.status = 'submitted')
  loop
    v_review := null;
    select id into v_review from public.reviews
     where cycle_id = p_cycle and employee_id = r.employee_id and reviewer_id = r.reviewer_id and kind = 'manager';
    if v_review is null then
      insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status)
      values (p_cycle, r.employee_id, r.reviewer_id, 'manager', 'draft') returning id into v_review;
    end if;

    insert into public.review_scores (review_id, goal_id, score, comment)
    select v_review, g.id,
           case g.status when 'done' then 4 when 'blocked' then 2 when 'missed' then 2 else 3 end,
           'Scored from the goal status (filled for the demo).'
      from public.goals g
     where g.cycle_id = p_cycle and g.employee_id = r.employee_id
       and not exists (select 1 from public.review_scores s where s.review_id = v_review and s.goal_id = g.id);

    insert into public.review_scores (review_id, competency_id, score, comment)
    select v_review, c.id, 3, 'Meets expectations (filled for the demo).'
      from public.competencies c
     where not exists (select 1 from public.review_scores s where s.review_id = v_review and s.competency_id = c.id);

    update public.reviews
       set status = 'submitted', submitted_at = now(),
           overall_comment = coalesce(overall_comment, 'Completed with the demo fill so calibration can start.')
     where id = v_review;
    v_count := v_count + 1;
  end loop;

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'demo.fill_reviews', 'cycle', p_cycle, jsonb_build_object('reviews', v_count));
  return v_count;
end $$;

-- Sign off calibration for every manager who hasn't yet, so HR can lock in a demo.
create or replace function public.demo_sign_off_all(p_cycle uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if not private.is_hr() then
    raise exception 'Only HR can do this' using errcode = '42501';
  end if;
  if private.cycle_status_of(p_cycle) <> 'calibrating' then
    raise exception 'Calibration is not open';
  end if;
  insert into public.calibration_signoffs (cycle_id, manager_id, note)
  select distinct p_cycle, m.id, 'Signed off for the demo.'
    from public.participants p
    join public.employees m on m.id in (p.reviewer_id, p.secondary_reviewer_id)
   where p.cycle_id = p_cycle and not p.excluded and (m.end_date is null or m.end_date > current_date)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'demo.sign_off_all', 'cycle', p_cycle, jsonb_build_object('signoffs', v_count));
  return v_count;
end $$;

grant execute on function public.demo_fill_missing_reviews(uuid) to authenticated;
grant execute on function public.demo_sign_off_all(uuid) to authenticated;
