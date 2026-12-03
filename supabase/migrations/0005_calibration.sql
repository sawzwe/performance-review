-- Requirement change, part 2 of 2:
-- "Before results are opened to employees, every manager has to calibrate ratings
--  together across teams first so the standard is aligned, and no employee can see
--  their own result until calibration is locked."
--
-- Flow: reviewing -> calibrating -> locked -> published.
--   calibrating: HR snapshots the calibrated ratings; every reviewer sees them across
--                teams (never their own row) and signs off.
--   locked:      ratings are final (no HR adjustments), nobody can change a score.
--   published:   only reachable from locked; employees see their result from here.

-- 1. Allowed moves (data, not code). 'closed' stays in the enum for old data but is no longer used.
delete from public.cycle_transitions where from_status in ('reviewing', 'closed');
insert into public.cycle_transitions (from_status, to_status, label) values
  ('reviewing',   'calibrating', 'Start calibration'),
  ('calibrating', 'reviewing',   'Reopen reviews'),
  ('calibrating', 'locked',      'Lock calibration'),
  ('locked',      'calibrating', 'Unlock calibration'),
  ('locked',      'published',   'Publish results')
on conflict do nothing;

-- 2. The calibrated ratings everyone discusses (written by HR from the fairness engine).
create table if not exists public.calibration_ratings (
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  reviewer_id uuid references public.employees(id),
  department text,
  raw_score numeric(4,2),
  final_score numeric(4,2),
  rating int check (rating between 1 and 5),
  rankable boolean not null default true,
  adjusted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (cycle_id, employee_id)
);

-- 3. Each reviewer's sign-off on the calibrated ratings.
create table if not exists public.calibration_signoffs (
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  manager_id uuid not null references public.employees(id) on delete cascade,
  signed_at timestamptz not null default now(),
  note text,
  primary key (cycle_id, manager_id)
);

alter table public.calibration_ratings enable row level security;
alter table public.calibration_signoffs enable row level security;

-- Is the current user a reviewer (primary or secondary) of anyone in this cycle?
create or replace function private.is_reviewer_in(cyc uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participants p
                 where p.cycle_id = cyc and not p.excluded
                   and private.my_employee_id() in (p.reviewer_id, p.secondary_reviewer_id))
$$;

-- Does this employee review anyone in this cycle (i.e. are they a manager here)?
create or replace function private.reviews_anyone_in(cyc uuid, emp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participants p
                 where p.cycle_id = cyc and not p.excluded and emp in (p.reviewer_id, p.secondary_reviewer_id))
$$;

-- Reviewers see calibrated ratings across teams during calibration, but never their own
-- row (no one sees their own result before publish) and never a fellow manager's row
-- unless they are that manager's reviewer.
drop policy if exists "see calibration ratings" on public.calibration_ratings;
create policy "see calibration ratings" on public.calibration_ratings for select to authenticated
  using (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) in ('calibrating', 'locked')
        and private.is_reviewer_in(cycle_id)
        and employee_id <> private.my_employee_id()
        and (not private.reviews_anyone_in(cycle_id, employee_id) or private.reviews_in_cycle(cycle_id, employee_id)))
  );
drop policy if exists "hr writes calibration ratings" on public.calibration_ratings;
create policy "hr writes calibration ratings" on public.calibration_ratings for all to authenticated
  using (private.is_hr() and private.cycle_status_of(cycle_id) in ('reviewing', 'calibrating'))
  with check (private.is_hr() and private.cycle_status_of(cycle_id) in ('reviewing', 'calibrating'));

drop policy if exists "see sign-offs" on public.calibration_signoffs;
create policy "see sign-offs" on public.calibration_signoffs for select to authenticated
  using (private.is_hr() or private.is_reviewer_in(cycle_id));
drop policy if exists "sign off as yourself" on public.calibration_signoffs;
create policy "sign off as yourself" on public.calibration_signoffs for insert to authenticated
  with check (manager_id = private.my_employee_id() and private.is_reviewer_in(cycle_id)
              and private.cycle_status_of(cycle_id) = 'calibrating');
drop policy if exists "withdraw own sign-off" on public.calibration_signoffs;
create policy "withdraw own sign-off" on public.calibration_signoffs for delete to authenticated
  using ((manager_id = private.my_employee_id() or private.is_hr())
         and private.cycle_status_of(cycle_id) = 'calibrating');

-- 4. Locked means final: HR adjustments only while reviewing or calibrating.
drop policy if exists "hr adjustments" on public.adjustments;
drop policy if exists "hr reads adjustments" on public.adjustments;
drop policy if exists "hr writes adjustments before lock" on public.adjustments;
create policy "hr reads adjustments" on public.adjustments for select to authenticated using (private.is_hr());
create policy "hr writes adjustments before lock" on public.adjustments for all to authenticated
  using (private.is_hr() and private.cycle_status_of(cycle_id) in ('reviewing', 'calibrating'))
  with check (private.is_hr() and private.cycle_status_of(cycle_id) in ('reviewing', 'calibrating'));

-- 5. Preconditions for each move.
create or replace function public.advance_cycle(p_cycle uuid, p_to public.cycle_status)
returns public.cycle_status
language plpgsql security definer set search_path = '' as $$
declare
  v_from public.cycle_status;
  v_missing int;
  v_no_reviewer int;
  v_unsigned int;
begin
  if not private.is_hr() then
    raise exception 'Only HR can change a cycle''s status' using errcode = '42501';
  end if;

  select status into v_from from public.cycles where id = p_cycle for update;
  if v_from is null then
    raise exception 'Cycle not found';
  end if;
  if not exists (select 1 from public.cycle_transitions where from_status = v_from and to_status = p_to) then
    raise exception 'Cannot move a cycle from % to %', v_from, p_to;
  end if;
  if p_to = 'published' then
    raise exception 'Use publish_cycle() to publish results';
  end if;

  if p_to = 'reviewing' and v_from = 'active' then
    select count(*) into v_no_reviewer from public.participants
    where cycle_id = p_cycle and not excluded and reviewer_id is null;
    if v_no_reviewer > 0 then
      raise exception '% people have no reviewer. Assign a reviewer before starting reviews.', v_no_reviewer;
    end if;
  end if;

  if p_to = 'calibrating' and v_from = 'reviewing' then
    -- Everyone included needs a submitted review from their current, active reviewer.
    select count(*) into v_missing from public.participants p
    join public.employees rv on rv.id = p.reviewer_id
    where p.cycle_id = p_cycle and not p.excluded
      and (rv.end_date is null or rv.end_date > current_date)
      and not exists (select 1 from public.reviews r
                      where r.cycle_id = p.cycle_id and r.employee_id = p.employee_id
                        and r.reviewer_id = p.reviewer_id and r.kind = 'manager' and r.status = 'submitted');
    select v_missing + count(*) into v_missing from public.participants p
    left join public.employees rv on rv.id = p.reviewer_id
    where p.cycle_id = p_cycle and not p.excluded
      and (p.reviewer_id is null or (rv.end_date is not null and rv.end_date <= current_date));
    if v_missing > 0 then
      raise exception '% people still have no submitted review. Extend, reassign or exclude them first.', v_missing;
    end if;
    -- A fresh calibration starts with no sign-offs.
    delete from public.calibration_signoffs where cycle_id = p_cycle;
  end if;

  if p_to = 'locked' then
    -- Every active reviewer in the cycle must have signed off on the calibrated ratings.
    select count(distinct m.id) into v_unsigned
    from public.participants p
    join public.employees m on m.id in (p.reviewer_id, p.secondary_reviewer_id)
    where p.cycle_id = p_cycle and not p.excluded
      and (m.end_date is null or m.end_date > current_date)
      and not exists (select 1 from public.calibration_signoffs s where s.cycle_id = p_cycle and s.manager_id = m.id);
    if v_unsigned > 0 then
      raise exception '% managers have not signed off on calibration yet.', v_unsigned;
    end if;
    if not exists (select 1 from public.calibration_ratings where cycle_id = p_cycle) then
      raise exception 'There are no calibrated ratings to lock.';
    end if;
  end if;

  update public.cycles set status = p_to where id = p_cycle;
  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'cycle.status', 'cycle', p_cycle,
          jsonb_build_object('from', v_from, 'to', p_to));
  return p_to;
end $$;

grant select, insert, update, delete on public.calibration_ratings to authenticated;
grant select, insert, delete on public.calibration_signoffs to authenticated;
