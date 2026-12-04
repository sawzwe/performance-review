-- Goals are agreed with the manager.
-- The employee proposes a goal; their reviewer (or HR) agrees it or asks for a change.
-- Only agreed goals count in the review. Enforced here so the browser can't skip it.

alter table public.goals add column if not exists approval text not null default 'agreed'
  check (approval in ('proposed', 'agreed', 'changes_requested'));
alter table public.goals add column if not exists approval_note text;
alter table public.goals add column if not exists approved_by uuid references public.employees(id) on delete set null;
alter table public.goals add column if not exists approval_at timestamptz;
-- Existing goals were set before approvals existed: they stay agreed (the column default).

create or replace function private.goal_approval_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.my_employee_id();
  own boolean := me is not null and me = new.employee_id and not private.is_hr();
begin
  if tg_op = 'INSERT' then
    if own then
      -- Your own new goal waits for your manager.
      new.approval := 'proposed'; new.approval_note := null; new.approved_by := null; new.approval_at := null;
    else
      -- Set by your manager or HR: agreed already.
      new.approval := 'agreed'; new.approved_by := me; new.approval_at := now();
    end if;
    return new;
  end if;

  if own then
    -- You can't agree your own goal.
    new.approval := old.approval; new.approval_note := old.approval_note;
    new.approved_by := old.approved_by; new.approval_at := old.approval_at;
    -- Changing what was agreed (not just progress) sends it back to your manager.
    if (new.title, new.metric, new.weight, new.due_date) is distinct from (old.title, old.metric, old.weight, old.due_date) then
      new.approval := 'proposed'; new.approved_by := null; new.approval_at := null;
    end if;
  elsif new.approval is distinct from old.approval then
    if new.approval = 'proposed' then
      new.approved_by := null; new.approval_at := null;
    else
      new.approved_by := me; new.approval_at := now();
    end if;
  end if;
  return new;
end $$;

drop trigger if exists goals_approval on public.goals;
create trigger goals_approval before insert or update on public.goals
  for each row execute function private.goal_approval_guard();

-- Demo story extras, re-applied after every "Reset demo data":
--   Nuttapong (joined in October) has one goal waiting for Krit to agree;
--   Krit meets Thanakorn every month, while other teams only meet quarterly.
create or replace function private.demo_extras() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_cycle uuid := (select id from public.cycles order by review_deadline desc limit 1);
  v_krit uuid := (select id from public.employees where code = 'E010');
  v_tk uuid := (select id from public.employees where code = 'E011');
begin
  update public.goals set approval = 'proposed'
   where cycle_id = v_cycle
     and id = (select g.id from public.goals g join public.employees e on e.id = g.employee_id
               where e.code = 'E018' and g.cycle_id = v_cycle order by g.weight asc limit 1);

  insert into public.check_ins (cycle_id, employee_id, author_id, held_on, mood, highlights, blockers, next_steps)
  select v_cycle, v_tk, v_krit, d::date, 4, h, null, n
  from (values
    ('2026-01-22', 'Agreed the year''s goals.', 'Draft the review workflow plan.'),
    ('2026-02-19', 'Workflow plan approved.', 'Start the UI build.'),
    ('2026-04-23', 'First release of the new review UI.', 'Collect feedback from two teams.'),
    ('2026-06-18', 'Latency work under way; p95 down 20%.', 'Finish the caching change.'),
    ('2026-07-23', 'Helped Product with the AI workflow.', 'Write it up for the wiki.'),
    ('2026-09-17', 'Test coverage at 70%.', 'Close the last gaps in billing.'),
    ('2026-11-19', 'All four goals done.', 'Prepare the self review.')
  ) as v(d, h, n)
  where v_cycle is not null and v_tk is not null and v_krit is not null
    and not exists (select 1 from public.check_ins c where c.employee_id = v_tk and c.held_on = v.d::date);
end $$;
revoke execute on function private.demo_extras() from public;

create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_hr() then
    raise exception 'Only HR can reset the demo' using errcode = '42501';
  end if;
  perform private.load_demo();
  perform private.demo_extras();
end $$;
grant execute on function public.reset_demo() to authenticated;

select private.demo_extras();
