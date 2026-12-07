-- Where the demo story stands, for the in-app demo guide. It reads a few facts that the
-- person signed in can't always see themselves (Thanakorn can't see whether Krit has
-- reviewed him yet), so it is security definer and returns counts and yes/no flags only,
-- never scores or comments. Demo personas: Thanakorn (E011), Krit (E010).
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
  inc as (select p.* from public.participants p where p.cycle_id = (select id from cur) and not p.excluded)
  select jsonb_build_object(
    'status', (select status from cur),
    'tkId', (select id from tk),
    'tkProposed', (select count(*) from public.goals g where g.cycle_id = (select id from cur) and g.employee_id = (select id from tk) and g.approval = 'proposed'),
    'tkAgreed', (select count(*) from public.goals g where g.cycle_id = (select id from cur) and g.employee_id = (select id from tk) and g.approval = 'agreed'),
    'withGoals', (select count(distinct g.employee_id) from public.goals g join inc on inc.employee_id = g.employee_id where g.cycle_id = (select id from cur) and g.approval = 'agreed'),
    'included', (select count(*) from inc),
    'tkSelf', exists (select 1 from public.reviews r where r.cycle_id = (select id from cur) and r.employee_id = (select id from tk) and r.kind = 'self' and r.status = 'submitted'),
    'kritReviewedTk', exists (select 1 from public.reviews r where r.cycle_id = (select id from cur) and r.employee_id = (select id from tk) and r.reviewer_id = (select id from kr) and r.kind = 'manager' and r.status = 'submitted'),
    'missing', (select count(*) from inc where not exists (
                  select 1 from public.reviews r where r.cycle_id = inc.cycle_id and r.employee_id = inc.employee_id
                    and r.reviewer_id = inc.reviewer_id and r.kind = 'manager' and r.status = 'submitted')),
    'signers', (select count(distinct inc.reviewer_id) from inc where inc.reviewer_id is not null),
    'signed', (select count(*) from public.calibration_signoffs s where s.cycle_id = (select id from cur)),
    'kritSigned', exists (select 1 from public.calibration_signoffs s where s.cycle_id = (select id from cur) and s.manager_id = (select id from kr))
  )
$$;
grant execute on function public.demo_state() to authenticated;
