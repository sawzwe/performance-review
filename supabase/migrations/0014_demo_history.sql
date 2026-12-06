-- Demo history: Annual Reviews 2023-2025, so a person's growth over the years can be
-- shown (a chart needs more than one point). For everyone who was there by mid-year,
-- scores are derived from their Mid-Year 2026 score with a steady per-person trend and
-- a little year-to-year noise (deterministic, so every reset gives the same story).
-- Re-applied after every "Reset demo data".
create or replace function private.demo_history() returns void
language plpgsql security definer set search_path = '' as $$
declare
  y int;
  v_cycle uuid;
  v_mid uuid := (select id from public.cycles where name = 'Mid-Year Review 2026');
begin
  -- A company-wide course the profile can suggest for Communication (e.g. English in meetings).
  insert into public.learning_items (competency_id, title, format, minutes)
  select c.id, 'Business English for meetings', 'course', 60 from public.competencies c
  where c.code = 'COM' and not exists (select 1 from public.learning_items l where l.title = 'Business English for meetings');
  if v_mid is null then return; end if;
  for y in 2023..2025 loop
    select id into v_cycle from public.cycles where name = 'Annual Review ' || y;
    if v_cycle is null then
      insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight, published_at)
      values ('Annual Review ' || y, make_date(y, 1, 1), make_date(y, 12, 31), make_date(y, 11, 28), 'published', 0.70,
              make_timestamptz(y, 12, 18, 9, 0, 0, 'Asia/Bangkok'))
      returning id into v_cycle;
    end if;
    insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details, published_at)
    select v_cycle, e.id, s.score,
           case when s.score >= 4.5 then 5 when s.score >= 3.5 then 4 when s.score >= 2.5 then 3 when s.score >= 1.5 then 2 else 1 end,
           true,
           jsonb_build_object(
             'label', (array['Unsatisfactory','Needs improvement','Meets expectations','Exceeds expectations','Outstanding'])
                      [case when s.score >= 4.5 then 5 when s.score >= 3.5 then 4 when s.score >= 2.5 then 3 when s.score >= 1.5 then 2 else 1 end],
             'summary', 'Annual review ' || y || '.'),
           make_timestamptz(y, 12, 18, 9, 0, 0, 'Asia/Bangkok')
    from public.results m
    join public.employees e on e.id = m.employee_id
    -- trend per person: between -0.10 (slipping) and +0.25 (growing) a year; noise +-0.15
    cross join lateral (
      select round(least(5, greatest(1.2,
               m.final_score
               - (2026 - y) * (-0.10 + (('x' || substr(md5(e.code || 'trend'), 1, 4))::bit(16)::int / 65535.0) * 0.35)
               + ((('x' || substr(md5(e.code || y::text), 1, 4))::bit(16)::int / 65535.0) - 0.5) * 0.3
             ))::numeric, 2) as score
    ) s
    where m.cycle_id = v_mid
      and m.final_score is not null
      and e.hire_date <= make_date(y, 6, 30)
      and not exists (select 1 from public.results r where r.cycle_id = v_cycle and r.employee_id = e.id);
  end loop;
end $$;
revoke execute on function private.demo_history() from public;

create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_hr() then
    raise exception 'Only HR can reset the demo' using errcode = '42501';
  end if;
  perform private.load_demo();
  perform private.demo_extras();
  perform private.demo_history();
end $$;
grant execute on function public.reset_demo() to authenticated;

select private.demo_history();
