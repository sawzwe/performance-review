-- People table: a seniority level for every employee.
-- Backfilled from job titles; new rows (including a demo reset) get one automatically
-- unless HR sets it explicitly.
alter table public.employees add column if not exists seniority text
  check (seniority in ('junior', 'mid', 'senior', 'lead', 'manager', 'head'));

create or replace function private.seniority_from_title(t text) returns text
language sql immutable set search_path = '' as $$
  select case
    when t ~* '\m(head|chief|director|vp|ceo|cto|coo|cfo)\M' then 'head'
    when t ~* '\mmanager\M' then 'manager'
    when t ~* '\m(lead|principal|staff)\M' then 'lead'
    when t ~* '\m(senior|sr)\M' then 'senior'
    when t ~* '\m(junior|jr|intern|associate|assistant)\M' then 'junior'
    else 'mid'
  end
$$;

create or replace function private.set_default_seniority() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.seniority is null then
    new.seniority := private.seniority_from_title(new.title);
  end if;
  return new;
end $$;

drop trigger if exists employees_default_seniority on public.employees;
create trigger employees_default_seniority before insert or update of title on public.employees
  for each row execute function private.set_default_seniority();

update public.employees set seniority = private.seniority_from_title(title) where seniority is null;
