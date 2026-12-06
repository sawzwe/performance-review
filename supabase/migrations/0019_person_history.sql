-- A person's published results over the years, for whoever may view that person
-- (themself, their manager, their reviewer, HR). The manager uses it as evidence when
-- rating potential. Read-only and published results only.
create or replace function public.person_history(p_employee uuid)
returns table (cycle_name text, period_end date, final_score numeric, rating int)
language sql stable security definer set search_path = '' as $$
  select c.name, c.period_end, r.final_score, r.rating
  from public.results r join public.cycles c on c.id = r.cycle_id
  where r.employee_id = p_employee and c.status = 'published' and r.final_score is not null
    and private.can_view_employee(p_employee)
  order by c.period_end
$$;
grant execute on function public.person_history(uuid) to authenticated;
