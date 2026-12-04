-- Performance Review: full database setup (schema + demo data) in one file.
-- Same content as migrations/0001_schema.sql + migrations/0002_demo_data.sql.
-- Paste into Supabase Dashboard > SQL Editor and click Run, once, on an empty project.

-- =====================================================================
-- Performance Review prototype - core schema
-- Tables, cycle state machine, helper functions and row-level security.
-- =====================================================================

create extension if not exists pgcrypto;

create schema if not exists private;

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.app_role as enum ('hr', 'manager', 'employee');
create type public.cycle_status as enum ('draft', 'active', 'reviewing', 'closed', 'published');
create type public.review_kind as enum ('self', 'manager');
create type public.review_status as enum ('draft', 'submitted');
create type public.goal_status as enum ('not_started', 'on_track', 'at_risk', 'blocked', 'done', 'missed');
-- Why a participant is excluded, unranked or needs attention. Codes, so the UI can translate them.
create type public.participant_reason as enum ('resigned', 'new_joiner', 'no_reviewer', 'reviewer_left', 'transfer');

-- ---------------------------------------------------------------------
-- Organisation
-- ---------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  full_name text not null,
  email text not null unique,
  title text not null,
  department_id uuid references public.departments(id),
  manager_id uuid references public.employees(id),
  hire_date date not null,
  end_date date,                -- set when someone leaves; "active" = null or in the future
  created_at timestamptz not null default now()
);
create index on public.employees (manager_id);
create index on public.employees (department_id);

-- Links a login (auth.users) to an employee record and an app role.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  employee_id uuid not null unique references public.employees(id) on delete cascade,
  role public.app_role not null default 'employee'
);

create table public.competencies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,          -- English fallback; the UI translates by code
  description text not null,
  sort_order int not null default 0
);

-- Learning suggestions linked to a competency (the "learning" part of the flywheel).
create table public.learning_items (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies(id) on delete cascade,
  title text not null,
  format text not null default 'course',
  minutes int not null default 60
);

-- ---------------------------------------------------------------------
-- Review cycles and the state machine
-- ---------------------------------------------------------------------
create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  period_start date not null,
  period_end date not null,
  review_deadline date not null,
  status public.cycle_status not null default 'draft',
  goal_weight numeric(3,2) not null default 0.70 check (goal_weight between 0 and 1),
  competency_weight numeric(3,2) generated always as (1 - goal_weight) stored,
  -- Business settings live on the cycle (not in env vars) so a published cycle can
  -- always be recalculated with exactly the rules it used.
  min_tenure_days int not null default 90 check (min_tenure_days >= 0),
  bias_threshold numeric(3,2) not null default 0.50 check (bias_threshold > 0),
  min_reviews_for_flag int not null default 4 check (min_reviews_for_flag >= 1),
  shrink_k numeric(3,1) not null default 2.0 check (shrink_k >= 0),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (period_end > period_start)
);

-- The allowed status moves live in data, not in code. Adding a step
-- (e.g. calibration) means adding rows here plus its precondition check.
create table public.cycle_transitions (
  from_status public.cycle_status not null,
  to_status public.cycle_status not null,
  label text not null,
  primary key (from_status, to_status)
);

insert into public.cycle_transitions (from_status, to_status, label) values
  ('draft', 'active', 'Open goal setting'),
  ('active', 'reviewing', 'Start reviews'),
  ('reviewing', 'closed', 'Close reviews'),
  ('closed', 'reviewing', 'Reopen reviews'),
  ('closed', 'published', 'Publish results');

-- Who is reviewed in a cycle, by whom, and whether they count in rankings.
create table public.participants (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  -- Current manager at review time. Null means "needs a reviewer" (e.g. manager left).
  reviewer_id uuid references public.employees(id),
  -- Previous manager for a mid-cycle transfer, weighted by months under them.
  secondary_reviewer_id uuid references public.employees(id),
  secondary_months int not null default 0 check (secondary_months between 0 and 12),
  -- Per-person deadline extension granted by HR.
  deadline_override date,
  -- excluded: not reviewed at all (e.g. resigned). rankable=false: reviewed but not ranked.
  excluded boolean not null default false,
  rankable boolean not null default true,
  reason_code public.participant_reason,
  note text,                    -- optional free text from HR
  unique (cycle_id, employee_id)
);
create index on public.participants (reviewer_id);
create index on public.participants (secondary_reviewer_id);

-- ---------------------------------------------------------------------
-- Performance management (year-round): goals and check-ins
-- ---------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  title text not null,
  description text,
  metric text,
  weight int not null check (weight between 0 and 100),
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  start_date date,
  due_date date,
  estimate_days int check (estimate_days > 0),
  completed_at date,
  progress int not null default 0 check (progress between 0 and 100),
  status public.goal_status not null default 'not_started',
  is_stretch boolean not null default false,
  cross_team boolean not null default false,
  cross_team_note text,
  -- Required when a goal finishes late or is blocked: estimates are ranges, but overruns need a reason.
  late_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.goals (cycle_id, employee_id);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  author_id uuid not null references public.employees(id),
  held_on date not null default current_date,
  mood int check (mood between 1 and 5),
  highlights text,
  blockers text,
  next_steps text,
  created_at timestamptz not null default now()
);
create index on public.check_ins (cycle_id, employee_id);

-- ---------------------------------------------------------------------
-- Performance review (periodic): reviews, scores, adjustments, results
-- ---------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  reviewer_id uuid not null references public.employees(id),
  kind public.review_kind not null,
  status public.review_status not null default 'draft',
  overall_comment text,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (cycle_id, employee_id, reviewer_id, kind),
  check (kind = 'manager' or reviewer_id = employee_id)
);
create index on public.reviews (cycle_id, reviewer_id);

-- One rating inside a review: either for a goal or for a competency, never both.
create table public.review_scores (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  goal_id uuid references public.goals(id) on delete cascade,
  competency_id uuid references public.competencies(id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text,
  check (num_nonnulls(goal_id, competency_id) = 1),
  unique (review_id, goal_id),
  unique (review_id, competency_id)
);
create index on public.review_scores (review_id);

-- Human decisions on the fairness engine's suggestion. The system flags, people decide.
create table public.adjustments (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  raw_score numeric(4,2) not null,
  suggested_score numeric(4,2) not null,
  final_score numeric(4,2) not null check (final_score between 1 and 5),
  decision text not null check (decision in ('accept_suggested', 'keep_raw', 'override')),
  reason text not null check (length(trim(reason)) > 0),
  decided_by uuid not null references public.employees(id),
  decided_at timestamptz not null default now(),
  unique (cycle_id, employee_id)
);

-- Snapshot written once at publish. Employees read this, never raw manager scores.
create table public.results (
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  final_score numeric(4,2),
  rating int check (rating between 1 and 5),
  rankable boolean not null,
  details jsonb not null default '{}'::jsonb,
  published_at timestamptz not null default now(),
  primary key (cycle_id, employee_id)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  to_employee_id uuid not null references public.employees(id) on delete cascade,
  message text not null,
  sent_by uuid references public.employees(id),
  sent_at timestamptz not null default now()
);

create table public.explanation_requests (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  question text not null,
  status text not null default 'open' check (status in ('open', 'answered')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_employee_id uuid references public.employees(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Helper functions (private schema, not exposed through the API)
-- ---------------------------------------------------------------------
create or replace function private.my_employee_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select employee_id from public.profiles where user_id = auth.uid()
$$;

create or replace function private.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where user_id = auth.uid()
$$;

create or replace function private.is_hr() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'hr' from public.profiles where user_id = auth.uid()), false)
$$;

-- Can the current user see this employee's performance data?
-- HR: everyone. Otherwise: yourself, your direct reports, or anyone you review in any cycle.
create or replace function private.can_view_employee(emp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_hr()
    or emp = private.my_employee_id()
    or exists (select 1 from public.employees e
               where e.id = emp and e.manager_id = private.my_employee_id())
    or exists (select 1 from public.participants p
               where p.employee_id = emp
                 and private.my_employee_id() in (p.reviewer_id, p.secondary_reviewer_id))
$$;

-- Is the current user a manager-side reviewer of this employee in this cycle?
create or replace function private.reviews_in_cycle(cyc uuid, emp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participants p
                 where p.cycle_id = cyc and p.employee_id = emp
                   and private.my_employee_id() in (p.reviewer_id, p.secondary_reviewer_id))
$$;

create or replace function private.is_active(p_end date) returns boolean
language sql stable set search_path = '' as $$
  select p_end is null or p_end > current_date
$$;

create or replace function private.cycle_status_of(cyc uuid) returns public.cycle_status
language sql stable security definer set search_path = '' as $$
  select status from public.cycles where id = cyc
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.departments enable row level security;
alter table public.employees enable row level security;
alter table public.profiles enable row level security;
alter table public.competencies enable row level security;
alter table public.learning_items enable row level security;
alter table public.cycles enable row level security;
alter table public.cycle_transitions enable row level security;
alter table public.participants enable row level security;
alter table public.goals enable row level security;
alter table public.check_ins enable row level security;
alter table public.reviews enable row level security;
alter table public.review_scores enable row level security;
alter table public.adjustments enable row level security;
alter table public.results enable row level security;
alter table public.reminders enable row level security;
alter table public.explanation_requests enable row level security;
alter table public.audit_log enable row level security;

-- Reference data: readable by any signed-in user, writable by HR.
create policy "read departments" on public.departments for select to authenticated using (true);
create policy "hr writes departments" on public.departments for all to authenticated using (private.is_hr()) with check (private.is_hr());
create policy "read employees" on public.employees for select to authenticated using (true);
create policy "hr writes employees" on public.employees for all to authenticated using (private.is_hr()) with check (private.is_hr());
create policy "read competencies" on public.competencies for select to authenticated using (true);
create policy "read learning" on public.learning_items for select to authenticated using (true);
create policy "read cycles" on public.cycles for select to authenticated using (true);
create policy "read transitions" on public.cycle_transitions for select to authenticated using (true);
-- Cycle status only changes through advance_cycle()/publish_cycle(); HR may edit other fields.
create policy "hr updates cycles" on public.cycles for update to authenticated using (private.is_hr()) with check (private.is_hr());

create policy "own profile or hr" on public.profiles for select to authenticated
  using (user_id = auth.uid() or private.is_hr());

-- Participants
create policy "see participants you can view" on public.participants for select to authenticated
  using (private.can_view_employee(employee_id));
create policy "hr manages participants" on public.participants for update to authenticated
  using (private.is_hr()) with check (private.is_hr());

-- Goals: owner and their reviewers edit while the cycle is open; HR always.
create policy "see goals you can view" on public.goals for select to authenticated
  using (private.can_view_employee(employee_id));
create policy "write own or team goals" on public.goals for insert to authenticated
  with check (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) in ('draft', 'active', 'reviewing')
        and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id)))
  );
create policy "update own or team goals" on public.goals for update to authenticated
  using (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) in ('draft', 'active', 'reviewing')
        and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id)))
  )
  with check (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) in ('draft', 'active', 'reviewing')
        and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id)))
  );
create policy "delete own or team goals" on public.goals for delete to authenticated
  using (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) in ('draft', 'active')
        and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id)))
  );

-- Check-ins (shared 1:1 notes)
create policy "see check-ins you can view" on public.check_ins for select to authenticated
  using (private.can_view_employee(employee_id));
create policy "write check-ins as self or reviewer" on public.check_ins for insert to authenticated
  with check (
    author_id = private.my_employee_id()
    and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id) or private.is_hr())
  );

-- Reviews: you see reviews you write, HR sees all, employees see only their own self-review.
-- Employees never read their manager's raw review; they read the published results snapshot.
create policy "see reviews" on public.reviews for select to authenticated
  using (private.is_hr() or reviewer_id = private.my_employee_id());
create policy "start own reviews" on public.reviews for insert to authenticated
  with check (
    reviewer_id = private.my_employee_id()
    and status = 'draft'
    and private.cycle_status_of(cycle_id) = 'reviewing'
    and ((kind = 'self' and employee_id = private.my_employee_id())
         or (kind = 'manager' and private.reviews_in_cycle(cycle_id, employee_id)))
  );
-- Drafts are editable by their author while reviewing; submitted reviews are locked
-- (HR can reopen by setting status back to draft).
create policy "edit own draft reviews" on public.reviews for update to authenticated
  using (
    (reviewer_id = private.my_employee_id() and status = 'draft'
       and private.cycle_status_of(cycle_id) = 'reviewing')
    or private.is_hr()
  )
  with check (
    (reviewer_id = private.my_employee_id() and private.cycle_status_of(cycle_id) = 'reviewing')
    or private.is_hr()
  );

create policy "see scores of visible reviews" on public.review_scores for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id
                 and (private.is_hr() or r.reviewer_id = private.my_employee_id())));
create policy "write scores of own draft reviews" on public.review_scores for all to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id
                 and r.reviewer_id = private.my_employee_id() and r.status = 'draft'
                 and private.cycle_status_of(r.cycle_id) = 'reviewing'))
  with check (exists (select 1 from public.reviews r where r.id = review_id
                 and r.reviewer_id = private.my_employee_id() and r.status = 'draft'
                 and private.cycle_status_of(r.cycle_id) = 'reviewing'));

-- Adjustments are HR-only decisions.
create policy "hr adjustments" on public.adjustments for all to authenticated
  using (private.is_hr()) with check (private.is_hr());

-- Results: visible to the employee and their reviewers only once the cycle is published.
create policy "see published results" on public.results for select to authenticated
  using (
    private.is_hr()
    or (private.cycle_status_of(cycle_id) = 'published'
        and (employee_id = private.my_employee_id() or private.reviews_in_cycle(cycle_id, employee_id)))
  );

create policy "see own reminders" on public.reminders for select to authenticated
  using (private.is_hr() or to_employee_id = private.my_employee_id());
create policy "hr sends reminders" on public.reminders for insert to authenticated
  with check (private.is_hr());

create policy "see explanation requests" on public.explanation_requests for select to authenticated
  using (private.is_hr() or employee_id = private.my_employee_id());
create policy "ask for an explanation" on public.explanation_requests for insert to authenticated
  with check (employee_id = private.my_employee_id()
              and private.cycle_status_of(cycle_id) = 'published');
create policy "hr answers explanations" on public.explanation_requests for update to authenticated
  using (private.is_hr()) with check (private.is_hr());

create policy "hr reads audit" on public.audit_log for select to authenticated using (private.is_hr());
create policy "signed-in users append audit" on public.audit_log for insert to authenticated
  with check (actor_employee_id = private.my_employee_id());

-- ---------------------------------------------------------------------
-- Business functions (called through supabase.rpc)
-- ---------------------------------------------------------------------

-- Create a cycle and enrol everyone who should be in it, handling the messy cases:
-- people who left, people with no active manager, and people too new to rank.
create or replace function public.create_cycle(
  p_name text, p_period_start date, p_period_end date, p_review_deadline date,
  p_goal_weight numeric default 0.70, p_min_tenure_days int default 90,
  p_bias_threshold numeric default 0.50, p_min_reviews_for_flag int default 4
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_cycle uuid;
begin
  if not private.is_hr() then
    raise exception 'Only HR can create review cycles' using errcode = '42501';
  end if;
  if p_review_deadline < p_period_start then
    raise exception 'Review deadline must be after the period starts';
  end if;

  insert into public.cycles (name, period_start, period_end, review_deadline, goal_weight,
                             min_tenure_days, bias_threshold, min_reviews_for_flag)
  values (p_name, p_period_start, p_period_end, p_review_deadline, p_goal_weight,
          p_min_tenure_days, p_bias_threshold, p_min_reviews_for_flag)
  returning id into v_cycle;

  insert into public.participants (cycle_id, employee_id, reviewer_id, excluded, rankable, reason_code)
  select v_cycle, e.id,
         case when private.is_active(m.end_date) then m.id end,
         -- Left before the period ended: not reviewed.
         coalesce(e.end_date < p_period_end, false),
         -- Joined too recently to compare fairly: reviewed, not ranked.
         not (e.hire_date > p_period_end - p_min_tenure_days),
         (case
           when e.end_date < p_period_end then 'resigned'
           when e.hire_date > p_period_end - p_min_tenure_days then 'new_joiner'
           when not private.is_active(m.end_date) then 'no_reviewer'
         end)::public.participant_reason
  from public.employees e
  join public.employees m on m.id = e.manager_id   -- the top of the org (CEO) is out of scope
  where e.hire_date <= p_period_end
    and (e.end_date is null or e.end_date >= p_period_start);

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'cycle.created', 'cycle', v_cycle, jsonb_build_object('name', p_name));
  return v_cycle;
end $$;

-- Move a cycle along the state machine, checking the preconditions of each step.
create or replace function public.advance_cycle(p_cycle uuid, p_to public.cycle_status)
returns public.cycle_status
language plpgsql security definer set search_path = '' as $$
declare
  v_from public.cycle_status;
  v_missing int;
  v_no_reviewer int;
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

  if p_to = 'reviewing' then
    select count(*) into v_no_reviewer from public.participants
    where cycle_id = p_cycle and not excluded and reviewer_id is null;
    if v_no_reviewer > 0 then
      raise exception '% people have no reviewer. Assign a reviewer before starting reviews.', v_no_reviewer;
    end if;
  end if;

  if p_to = 'closed' then
    -- Every included person needs a submitted manager review from their current reviewer,
    -- or HR must explicitly exclude them. Nobody is silently counted as zero.
    select count(*) into v_missing from public.participants p
    where p.cycle_id = p_cycle and not p.excluded
      and not exists (select 1 from public.reviews r
                      where r.cycle_id = p.cycle_id and r.employee_id = p.employee_id
                        and r.reviewer_id = p.reviewer_id and r.kind = 'manager' and r.status = 'submitted');
    if v_missing > 0 then
      raise exception '% manager reviews are still missing. Extend, reassign or exclude them first.', v_missing;
    end if;
  end if;

  update public.cycles set status = p_to where id = p_cycle;
  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'cycle.status', 'cycle', p_cycle,
          jsonb_build_object('from', v_from, 'to', p_to));
  return p_to;
end $$;

-- Publish: write the results snapshot (computed by the fairness engine in the app)
-- and flip the status in one transaction.
create or replace function public.publish_cycle(p_cycle uuid, p_results jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_from public.cycle_status;
  v_count int;
begin
  if not private.is_hr() then
    raise exception 'Only HR can publish results' using errcode = '42501';
  end if;
  select status into v_from from public.cycles where id = p_cycle for update;
  if not exists (select 1 from public.cycle_transitions where from_status = v_from and to_status = 'published') then
    raise exception 'Cannot publish a cycle that is %', v_from;
  end if;

  delete from public.results where cycle_id = p_cycle;
  insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details)
  select p_cycle, (r->>'employee_id')::uuid, (r->>'final_score')::numeric, (r->>'rating')::int,
         (r->>'rankable')::boolean, coalesce(r->'details', '{}'::jsonb)
  from jsonb_array_elements(p_results) r;
  get diagnostics v_count = row_count;

  update public.cycles set status = 'published', published_at = now() where id = p_cycle;
  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'cycle.published', 'cycle', p_cycle, jsonb_build_object('results', v_count));
  return v_count;
end $$;

-- Submit a review: validates completeness server-side, then locks it.
create or replace function public.submit_review(p_review uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_r public.reviews;
  v_goals int; v_goal_scores int; v_comps int; v_comp_scores int; v_extreme_no_comment int;
begin
  select * into v_r from public.reviews where id = p_review for update;
  if v_r.id is null or v_r.reviewer_id <> private.my_employee_id() then
    raise exception 'You can only submit your own reviews' using errcode = '42501';
  end if;
  if v_r.status = 'submitted' then
    raise exception 'This review is already submitted';
  end if;
  if private.cycle_status_of(v_r.cycle_id) <> 'reviewing' then
    raise exception 'Reviews are not open for this cycle';
  end if;

  select count(*) into v_goals from public.goals where cycle_id = v_r.cycle_id and employee_id = v_r.employee_id;
  select count(*) into v_comps from public.competencies;
  select count(goal_id), count(competency_id),
         count(*) filter (where score in (1, 5) and coalesce(trim(comment), '') = '')
    into v_goal_scores, v_comp_scores, v_extreme_no_comment
  from public.review_scores where review_id = p_review;

  if v_goal_scores < v_goals or v_comp_scores < v_comps then
    raise exception 'Rate every goal (% of %) and competency (% of %) before submitting',
      v_goal_scores, v_goals, v_comp_scores, v_comps;
  end if;
  if v_extreme_no_comment > 0 then
    raise exception 'Ratings of 1 or 5 need a comment explaining why (% missing)', v_extreme_no_comment;
  end if;

  update public.reviews set status = 'submitted', submitted_at = now(), updated_at = now() where id = p_review;
  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details)
  values (private.my_employee_id(), 'review.submitted', 'review', p_review,
          jsonb_build_object('employee_id', v_r.employee_id, 'kind', v_r.kind));
end $$;

grant execute on function public.create_cycle(text, date, date, date, numeric, int, numeric, int) to authenticated;
grant execute on function public.advance_cycle(uuid, public.cycle_status) to authenticated;
grant execute on function public.publish_cycle(uuid, jsonb) to authenticated;
grant execute on function public.submit_review(uuid) to authenticated;

-- A manager's own rating pattern vs the company, without exposing anyone else's reviews.
-- Returns aggregates only (simple average of all item ratings in submitted manager reviews).
create or replace function public.my_rating_pattern(p_cycle uuid)
returns table (my_avg numeric, my_reviews int, company_avg numeric, company_reviews int)
language sql stable security definer set search_path = '' as $$
  with per_review as (
    select r.reviewer_id, avg(s.score) as avg_score
    from public.reviews r join public.review_scores s on s.review_id = r.id
    where r.cycle_id = p_cycle and r.kind = 'manager' and r.status = 'submitted'
    group by r.id, r.reviewer_id
  )
  select round(avg(avg_score) filter (where reviewer_id = private.my_employee_id()), 2),
         (count(*) filter (where reviewer_id = private.my_employee_id()))::int,
         round(avg(avg_score), 2),
         count(*)::int
  from per_review
$$;
grant execute on function public.my_rating_pattern(uuid) to authenticated;

-- Generated by scripts/generate-seed.ts. Do not edit by hand.
-- Demo data for a fictional company, Lotus Ridge Co., Ltd. All people and data are made up.
-- private.load_demo() wipes and reloads all app data; public.reset_demo() lets HR run it from the app.
-- Demo password for every account: Demo@2026

create or replace function private.load_demo() returns void
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
declare
  t text[] := array['Roll out the annual review process','100% of managers trained','Reduce time-to-hire','Median under 35 days','Waited on the data team for the new event schema (dependency).','Launch onboarding buddy program','Every new joiner has a buddy','Scope grew after customer feedback: two extra integrations were added mid-way.','Ship the new review workflow UI','Released to all customers','Cut API p95 latency','p95 under 300 ms','Raise automated test coverage','Coverage from 55% to 75%','Reduce production incidents','Fewer than 2 Sev-2 incidents per quarter','Ran AI-tooling sessions for Product and Marketing; 9 people now use the workflow.','Build an internal data assistant for the Sales team','Sales can pull customer usage stats without asking Engineering','Used daily by Sales and Customer Success to prepare renewal calls.','Migrate background jobs to queues','All jobs on the new queue','Payment provider API was down for four days in August; work resumed once it was back.','Need access to the analytics warehouse.','Staging environment unstable, deploys failing intermittently.','Improve activation funnel','Week-1 activation from 40% to 50%','Define the 2027 roadmap','Roadmap approved by leadership','Run 20 customer interviews','20 interviews with written synthesis','Launch payroll onboarding redesign','Setup time down 30%','Covered for a teammate on leave for three weeks, so this slipped.','Waiting on legal sign-off for the new contract template.','Keep CRM data clean','95% of deals with next step and close date','Expand mid-market pipeline','Pipeline coverage 3x','Book qualified meetings','240 qualified meetings','Hit annual new-revenue quota','THB 12M new ARR','Unclear ownership between Product and Engineering for this metric.','Onboard new customers on time','90% live within 30 days','Cut first-response time','Median under 2 hours','Keep gross retention above target','GRR 92% or higher','Publish help-centre articles','25 new articles','Refresh brand guidelines','New guidelines adopted by all teams','Launch the HR Insights blog series','12 articles published','Grow inbound leads','+35% marketing-qualified leads','Tried a new AI-assisted workflow and cut the weekly report time in half.','Book a session with the design team to align on the flow.','Customer call went well; they asked for a follow-up demo.','Pick one course from the learning list on communication.','Presented progress at the all-hands.','Paired with a new joiner on the onboarding tasks.','Agree the scope for the next milestone by Friday.','Closed out the sprint goals and helped review two PRs from the team.','Wrote up the incident review and shared learnings with the team.','Share a written plan before starting the next goal.','Proud of what I shipped; I want to improve how early I raise blockers.','A steady year with good progress.','Delivered ahead of plan with good quality.','Beat the target and kept others informed.','Owns their tasks reliably.','Actively helps other teams.','Clear and timely updates.','Finds smart, practical solutions.','Learns fast and shares it.','I focused on delivering my main goals and learning new tools this year.','Partly delivered, with gaps in quality and timing.','Met the target with normal support.','Takes ownership beyond their own tasks.','Works well with the team.','A solid year. I would like more ownership of larger projects next year.','Keeps learning steadily.','One of the strongest contributors this year.','Delivered what was agreed.','Very clear; asks the right questions up front.','Fell short of the target; needs a clearer plan next time.','Solves problems well.','Slow to adopt new tools.','Sometimes waits to be chased.','Could raise blockers earlier.','A difficult year; we agreed a clear development plan.','Did not deliver; we discussed blockers but follow-through was missing.','Collaboration is uneven.','Needs help to find a way forward.','Outstanding delivery; set the bar for others.','Makes everyone around them better.','Drives outcomes end to end without being asked.','Exceptional: exceeded the target and lifted the team around them.','Exceptional communicator; others copy their updates.','Solves the hardest problems and explains the trade-offs.','Leads learning for the team (e.g. AI tools).','Steady first half with goals on track.','Strong first half; consistently delivered high-priority goals.','Behind on key goals; agreed a support plan with their manager.'];
  v_mid uuid;
  v_annual uuid;
begin
  -- Wipe app data (logins are kept and re-linked).
  delete from public.audit_log where true; delete from public.explanation_requests where true; delete from public.reminders where true;
  delete from public.results where true; delete from public.adjustments where true; delete from public.review_scores where true;
  delete from public.reviews where true; delete from public.check_ins where true; delete from public.goals where true;
  delete from public.participants where true; delete from public.cycles where true; delete from public.learning_items where true;
  delete from public.competencies where true; delete from public.profiles where true;
  update public.employees set manager_id = null where true;
  delete from public.employees where true; delete from public.departments where true;

  insert into public.departments (name) values
('Executive'),
('People'),
('Engineering'),
('Product & Design'),
('Sales'),
('Customer Success'),
('Marketing');

  insert into public.employees (code, full_name, email, title, department_id, hire_date, end_date)
  select v.code, v.name, v.email, v.title, d.id, v.hire::date, v.endd::date
  from (values
('E001','Somchai Prasert','somchai@lotusridge.test','Chief Executive Officer','Executive','2018-03-01',null),
('E002','Nattaya Srisuk','hr@example.com','Head of People','People','2019-06-03',null),
('E003','Kanya Thepsiri','kanya@lotusridge.test','HR Officer','People','2022-01-10',null),
('E010','Krit Wongsakul','krit@lotusridge.test','Engineering Manager','Engineering','2019-02-11',null),
('E011','Thanakorn Jaidee','thanakorn@lotusridge.test','Senior Frontend Engineer','Engineering','2021-04-19',null),
('E012','Supansa Kittisak','supansa@lotusridge.test','Senior Backend Engineer','Engineering','2020-09-01',null),
('E013','Pongsakorn Mahamad','pongsakorn@lotusridge.test','Backend Engineer','Engineering','2022-07-04',null),
('E014','Waritsara Boonyarat','waritsara@lotusridge.test','QA Engineer','Engineering','2023-02-13',null),
('E015','Chanin Siriwat','chanin@lotusridge.test','Frontend Engineer','Engineering','2023-08-21',null),
('E016','Arthit Phromma','arthit@lotusridge.test','DevOps Engineer','Engineering','2021-11-08',null),
('E017','Ratchanee Suksawat','ratchanee@lotusridge.test','Mobile Engineer','Engineering','2023-05-02',null),
('E018','Nuttapong Inthara','nuttapong@lotusridge.test','Junior Backend Engineer','Engineering','2026-10-20',null),
('E020','Ploy Chaiyaporn','ploy@lotusridge.test','Head of Product','Product & Design','2020-01-06',null),
('E021','Pimchanok Saelim','pimchanok@lotusridge.test','Product Designer','Product & Design','2022-03-14',null),
('E022','Jirayu Tangsiri','jirayu@lotusridge.test','Product Manager','Product & Design','2021-06-21',null),
('E023','Sasithorn Noppakun','sasithorn@lotusridge.test','UX Researcher','Product & Design','2023-01-09',null),
('E024','Teerapat Khamdee','teerapat@lotusridge.test','Product Analyst','Product & Design','2024-04-01',null),
('E030','Anan Rattanakul','anan@lotusridge.test','Sales Manager','Sales','2019-09-16',null),
('E031','Wanida Somboon','wanida@lotusridge.test','Account Executive','Sales','2022-05-23',null),
('E032','Korn Chaisiri','korn@lotusridge.test','Senior Account Executive','Sales','2020-11-02',null),
('E033','Benjamas Pongpan','benjamas@lotusridge.test','Sales Development Rep','Sales','2024-01-15',null),
('E034','Kittipat Wattana','kittipat@lotusridge.test','Sales Development Rep','Sales','2024-06-03',null),
('E035','Orawan Sangthong','orawan@lotusridge.test','Account Executive','Sales','2023-03-20',null),
('E036','Phakphum Rojana','phakphum@lotusridge.test','Sales Operations Analyst','Sales','2022-10-10',null),
('E040','Siriporn Thongdee','siriporn@lotusridge.test','Customer Success Manager','Customer Success','2020-05-18',null),
('E041','Chalermchai Nimit','chalermchai@lotusridge.test','Customer Success Specialist','Customer Success','2022-02-07',null),
('E042','Duangjai Kaewmanee','duangjai@lotusridge.test','Customer Success Specialist','Customer Success','2021-08-30',null),
('E043','Yossawat Charoen','yossawat@lotusridge.test','Implementation Specialist','Customer Success','2023-06-12',null),
('E044','Malee Inprasit','malee@lotusridge.test','Support Lead','Customer Success','2020-12-01',null),
('E045','Sakda Panyawong','sakda@lotusridge.test','Customer Success Specialist','Customer Success','2023-09-04','2026-09-30'),
('E046','Rungnapa Wisetsak','rungnapa@lotusridge.test','Onboarding Specialist','Customer Success','2024-02-19',null),
('E050','Thanawat Boonmee','thanawat@lotusridge.test','Marketing Manager','Marketing','2021-01-11','2026-11-10'),
('E051','Natcha Ruangrit','natcha@lotusridge.test','Content Marketer','Marketing','2022-08-08',null),
('E052','Apichart Somsri','apichart@lotusridge.test','Performance Marketer','Marketing','2023-04-17',null),
('E053','Lalita Chantra','lalita@lotusridge.test','Brand Designer','Marketing','2024-03-04',null)
  ) v(code, name, email, title, dept, hire, endd)
  join public.departments d on d.name = v.dept;

  update public.employees e set manager_id = m.id
  from (values ('E002','E001'),('E003','E002'),('E010','E001'),('E011','E010'),('E012','E010'),('E013','E010'),('E014','E010'),('E015','E010'),('E016','E010'),('E017','E010'),('E018','E010'),('E020','E001'),('E021','E020'),('E022','E020'),('E023','E020'),('E024','E020'),('E030','E001'),('E031','E030'),('E032','E030'),('E033','E030'),('E034','E030'),('E035','E030'),('E036','E030'),('E040','E001'),('E041','E040'),('E042','E040'),('E043','E040'),('E044','E040'),('E045','E040'),('E046','E040'),('E050','E001'),('E051','E050'),('E052','E050'),('E053','E050')) v(code, mgr)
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
  left join (values ('E001','manager'),('E002','hr'),('E010','manager'),('E020','manager'),('E030','manager'),('E040','manager'),('E050','manager')) r(code, role) on r.code = e.code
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
('OWN','Driving work end to end','course',45),
('OWN','Writing a one-page plan','guide',20),
('COL','Working across teams','course',60),
('COL','Running a good handover','guide',15),
('COM','Clear written updates','course',40),
('COM','Raising blockers early','workshop',90),
('PRB','Structured problem solving','course',75),
('PRB','Making trade-offs explicit','guide',20),
('LRN','AI tools for everyday work','course',60),
('LRN','Teaching what you learn','workshop',60)
  ) v(code, title, format, minutes)
  join public.competencies c on c.code = v.code;

  insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight, published_at)
  values ('Mid-Year Review 2026', '2026-01-01', '2026-06-30', '2026-07-10', 'published', 0.70, '2026-07-15 09:00:00+07')
  returning id into v_mid;
  insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight)
  values ('Annual Review 2026', '2026-01-01', '2026-12-31', '2026-11-28', 'reviewing', 0.70)
  returning id into v_annual;

  insert into public.participants (cycle_id, employee_id, reviewer_id, secondary_reviewer_id, secondary_months, deadline_override, excluded, rankable, reason_code, note)
  select v_annual, e.id, r.id, s.id, v.sm, v.ov::date, v.ex, v.rk, v.reason::public.participant_reason, v.note
  from (values
('E002','E001',null,0,null,false,true,null,null),
('E003','E002',null,0,null,false,true,null,null),
('E010','E001',null,0,null,false,true,null,null),
('E011','E010',null,0,null,false,true,null,null),
('E012','E010',null,0,null,false,true,null,null),
('E013','E010',null,0,null,false,true,null,null),
('E014','E010',null,0,null,false,true,null,null),
('E015','E010',null,0,null,false,true,null,null),
('E016','E010',null,0,null,false,true,null,null),
('E017','E010',null,0,null,false,true,null,null),
('E018','E010',null,0,null,false,false,'new_joiner',null),
('E020','E001',null,0,null,false,true,null,null),
('E021','E020','E010',7,null,false,true,'transfer','Moved from Engineering to Product on 1 Aug 2026.'),
('E022','E020',null,0,null,false,true,null,null),
('E023','E020',null,0,null,false,true,null,null),
('E024','E020',null,0,null,false,true,null,null),
('E030','E001',null,0,null,false,true,null,null),
('E031','E030',null,0,null,false,true,null,null),
('E032','E030',null,0,null,false,true,null,null),
('E033','E030',null,0,null,false,true,null,null),
('E034','E030',null,0,null,false,true,null,null),
('E035','E030',null,0,null,false,true,null,null),
('E036','E030',null,0,null,false,true,null,null),
('E040','E001',null,0,null,false,true,null,null),
('E041','E040',null,0,null,false,true,null,null),
('E042','E040',null,0,null,false,true,null,null),
('E043','E040',null,0,null,false,true,null,null),
('E044','E040',null,0,null,false,true,null,null),
('E045','E040',null,0,null,true,false,'resigned',null),
('E046','E040',null,0,'2026-12-05',false,true,null,'Deadline extended: manager on leave 24-27 Nov.'),
('E050','E001',null,0,null,true,false,'resigned',null),
('E051','E050',null,0,null,false,true,'reviewer_left',null),
('E052','E050',null,0,null,false,true,'reviewer_left',null),
('E053','E050',null,0,null,false,true,'reviewer_left',null)
  ) v(code, rev, sec, sm, ov, ex, rk, reason, note)
  join public.employees e on e.code = v.code
  left join public.employees r on r.code = v.rev
  left join public.employees s on s.code = v.sec;

  create temp table tmp_goals on commit drop as
  select gen_random_uuid() as id, v.*
  from (values
('E002',1,1,2,40,'high','2026-01-15','2026-03-14',30,'2026-03-14',100,'done',false,false,null,null),
('E002',2,3,4,35,'medium','2026-01-15','2026-04-03',40,'2026-04-21',100,'done',false,false,null,5),
('E002',3,6,7,25,'low','2026-04-01','2026-04-30',15,'2026-05-16',100,'done',false,false,null,8),
('E003',1,3,4,40,'high','2026-03-01','2026-05-18',40,'2026-06-12',100,'done',false,false,null,5),
('E003',2,1,2,35,'medium','2026-01-15','2026-03-14',30,null,64,'on_track',false,false,null,null),
('E003',3,6,7,25,'medium','2026-02-01','2026-03-02',15,'2026-02-22',100,'done',false,false,null,null),
('E010',1,9,10,30,'high','2026-03-01','2026-04-28',30,null,60,'on_track',false,false,null,null),
('E010',2,11,12,30,'medium','2026-04-01','2026-05-10',20,null,49,'at_risk',false,false,null,null),
('E010',3,13,14,20,'medium','2026-03-01','2026-04-19',25,'2026-04-12',100,'done',false,false,null,null),
('E010',4,15,16,20,'medium','2026-04-01','2026-06-18',40,'2026-06-15',100,'done',false,false,null,null),
('E011',1,9,10,30,'high','2026-04-01','2026-05-29',30,'2026-05-23',100,'done',true,false,null,null),
('E011',2,11,12,30,'medium','2026-04-01','2026-05-10',20,'2026-05-26',100,'done',false,true,17,8),
('E011',3,13,14,20,'medium','2026-03-01','2026-04-19',25,'2026-05-08',100,'done',false,false,null,8),
('E011',4,15,16,20,'medium','2026-04-01','2026-06-18',40,'2026-06-15',100,'done',false,false,null,null),
('E012',1,18,19,30,'high','2026-02-01','2026-03-31',30,'2026-09-12',100,'done',true,true,20,null),
('E012',2,21,22,30,'medium','2026-02-01','2026-03-02',15,'2026-02-21',100,'done',false,false,null,null),
('E012',3,11,12,20,'low','2026-04-01','2026-05-10',20,'2026-05-06',100,'done',false,false,null,null),
('E012',4,13,14,20,'low','2026-01-15','2026-03-05',25,'2026-03-11',100,'done',false,false,null,8),
('E013',1,9,10,40,'high','2026-02-01','2026-03-31',30,null,67,'on_track',false,false,null,null),
('E013',2,15,16,35,'medium','2026-02-01','2026-04-20',40,null,49,'at_risk',false,false,null,null),
('E013',3,21,22,25,'medium','2026-01-15','2026-02-13',15,null,54,'at_risk',false,false,null,null),
('E014',1,21,22,30,'high','2026-03-01','2026-03-30',15,'2026-04-24',100,'done',false,false,null,5),
('E014',2,15,16,30,'medium','2026-02-01','2026-04-20',40,'2026-04-27',100,'done',false,false,null,23),
('E014',3,11,12,20,'medium','2026-01-15','2026-02-23',20,'2026-02-21',100,'done',false,false,null,null),
('E014',4,9,10,20,'low','2026-01-15','2026-03-14',30,'2026-03-06',100,'done',false,false,null,null),
('E015',1,15,16,40,'high','2026-01-15','2026-04-03',40,'2026-04-01',100,'done',false,false,null,null),
('E015',2,21,22,35,'medium','2026-02-01','2026-03-02',15,null,19,'blocked',false,false,null,24),
('E015',3,9,10,25,'low','2026-01-15','2026-03-14',30,null,55,'at_risk',false,false,null,null),
('E016',1,15,16,30,'high','2026-02-01','2026-04-20',40,null,54,'at_risk',false,false,null,null),
('E016',2,13,14,30,'medium','2026-01-15','2026-03-05',25,'2026-03-23',100,'done',false,false,null,5),
('E016',3,11,12,20,'low','2026-01-15','2026-02-23',20,null,57,'at_risk',false,false,null,null),
('E016',4,21,22,20,'medium','2026-01-15','2026-02-13',15,null,64,'on_track',false,false,null,null),
('E017',1,9,10,40,'high','2026-02-01','2026-03-31',30,null,65,'on_track',false,false,null,null),
('E017',2,15,16,35,'medium','2026-01-15','2026-04-03',40,null,19,'blocked',false,false,null,25),
('E017',3,11,12,25,'medium','2026-01-15','2026-02-23',20,null,16,'missed',false,false,null,5),
('E018',1,9,10,60,'high','2026-10-27','2026-12-24',30,null,35,'on_track',false,false,null,null),
('E018',2,11,12,40,'medium','2026-10-27','2026-12-05',20,null,35,'on_track',false,false,null,null),
('E020',1,26,27,40,'high','2026-04-01','2026-06-18',40,'2026-07-06',100,'done',false,false,null,23),
('E020',2,28,29,35,'medium','2026-01-15','2026-02-23',20,'2026-03-19',100,'done',false,false,null,23),
('E020',3,30,31,25,'low','2026-01-15','2026-03-05',25,null,67,'on_track',false,false,null,null),
('E021',1,32,33,30,'high','2026-01-15','2026-03-24',35,'2026-03-22',100,'done',false,false,null,null),
('E021',2,30,31,30,'medium','2026-01-15','2026-03-05',25,'2026-02-28',100,'done',false,false,null,null),
('E021',3,28,29,20,'medium','2026-03-01','2026-04-09',20,'2026-04-07',100,'done',false,false,null,null),
('E021',4,26,27,20,'low','2026-03-01','2026-05-18',40,null,66,'on_track',false,false,null,null),
('E022',1,26,27,40,'high','2026-01-15','2026-04-03',40,'2026-03-28',100,'done',false,false,null,null),
('E022',2,28,29,35,'medium','2026-02-01','2026-03-12',20,'2026-04-03',100,'done',false,false,null,34),
('E022',3,30,31,25,'low','2026-01-15','2026-03-05',25,'2026-03-02',100,'done',false,false,null,null),
('E023',1,30,31,30,'high','2026-01-15','2026-03-05',25,null,52,'at_risk',false,false,null,null),
('E023',2,32,33,30,'medium','2026-03-01','2026-05-08',35,null,59,'on_track',false,false,null,null),
('E023',3,28,29,20,'medium','2026-01-15','2026-02-23',20,null,26,'missed',false,false,null,8),
('E023',4,26,27,20,'low','2026-01-15','2026-04-03',40,null,62,'on_track',false,false,null,null),
('E024',1,26,27,40,'high','2026-01-15','2026-04-03',40,null,54,'at_risk',false,false,null,null),
('E024',2,28,29,35,'medium','2026-03-01','2026-04-09',20,null,29,'blocked',false,false,null,35),
('E024',3,30,31,25,'medium','2026-04-01','2026-05-20',25,null,53,'at_risk',false,false,null,null),
('E030',1,36,37,40,'high','2026-03-01','2026-03-30',15,'2026-03-29',100,'done',false,false,null,null),
('E030',2,38,39,35,'medium','2026-02-01','2026-04-20',40,'2026-04-16',100,'done',false,false,null,null),
('E030',3,40,41,25,'medium','2026-01-15','2026-04-23',50,null,48,'at_risk',false,false,null,null),
('E031',1,42,43,40,'high','2026-01-15','2026-05-12',60,'2026-05-24',100,'done',false,false,null,34),
('E031',2,40,41,35,'medium','2026-02-01','2026-05-10',50,null,60,'on_track',false,false,null,null),
('E031',3,38,39,25,'low','2026-02-01','2026-04-20',40,null,45,'missed',false,false,null,5),
('E032',1,42,43,40,'high','2026-01-15','2026-05-12',60,'2026-05-09',100,'done',true,false,null,null),
('E032',2,40,41,35,'medium','2026-01-15','2026-04-23',50,'2026-04-20',100,'done',false,false,null,null),
('E032',3,38,39,25,'medium','2026-02-01','2026-04-20',40,'2026-05-07',100,'done',false,false,null,23),
('E033',1,36,37,30,'high','2026-02-01','2026-03-02',15,null,65,'on_track',false,false,null,null),
('E033',2,38,39,30,'medium','2026-01-15','2026-04-03',40,'2026-04-03',100,'done',false,false,null,null),
('E033',3,40,41,20,'medium','2026-02-01','2026-05-10',50,null,39,'missed',false,false,null,34),
('E033',4,42,43,20,'medium','2026-02-01','2026-05-29',60,null,50,'at_risk',false,false,null,null),
('E034',1,40,41,40,'high','2026-04-01','2026-07-08',50,null,59,'on_track',false,false,null,null),
('E034',2,42,43,35,'medium','2026-03-01','2026-06-26',60,null,65,'on_track',false,false,null,null),
('E034',3,38,39,25,'low','2026-04-01','2026-06-18',40,null,68,'on_track',false,false,null,null),
('E035',1,36,37,40,'high','2026-03-01','2026-03-30',15,null,64,'on_track',false,false,null,null),
('E035',2,42,43,35,'medium','2026-03-01','2026-06-26',60,'2026-06-19',100,'done',false,false,null,null),
('E035',3,40,41,25,'medium','2026-04-01','2026-07-08',50,null,60,'on_track',false,false,null,null),
('E036',1,36,37,30,'high','2026-04-01','2026-04-30',15,null,65,'on_track',false,false,null,null),
('E036',2,42,43,30,'medium','2026-03-01','2026-06-26',60,'2026-06-24',100,'done',false,false,null,null),
('E036',3,38,39,20,'medium','2026-01-15','2026-04-03',40,null,25,'blocked',false,false,null,44),
('E036',4,40,41,20,'medium','2026-04-01','2026-07-08',50,null,67,'on_track',false,false,null,null),
('E040',1,45,46,30,'high','2026-03-01','2026-05-28',45,'2026-05-25',100,'done',false,false,null,null),
('E040',2,47,48,30,'medium','2026-01-15','2026-03-14',30,'2026-03-05',100,'done',false,false,null,null),
('E040',3,49,50,20,'medium','2026-01-15','2026-05-12',60,'2026-06-06',100,'done',false,false,null,5),
('E040',4,51,52,20,'low','2026-02-01','2026-03-12',20,'2026-03-29',100,'done',false,false,null,34),
('E041',1,49,50,40,'high','2026-02-01','2026-05-29',60,'2026-05-25',100,'done',false,false,null,null),
('E041',2,47,48,35,'medium','2026-03-01','2026-04-28',30,null,50,'at_risk',false,false,null,null),
('E041',3,51,52,25,'low','2026-04-01','2026-05-10',20,null,66,'on_track',false,false,null,null),
('E042',1,47,48,30,'high','2026-01-15','2026-03-14',30,'2026-03-09',100,'done',false,false,null,null),
('E042',2,51,52,30,'medium','2026-03-01','2026-04-09',20,'2026-04-27',100,'done',false,false,null,23),
('E042',3,49,50,20,'low','2026-04-01','2026-07-27',60,'2026-07-27',100,'done',false,false,null,null),
('E042',4,45,46,20,'low','2026-03-01','2026-05-28',45,null,60,'on_track',false,false,null,null),
('E043',1,51,52,40,'high','2026-01-15','2026-02-23',20,'2026-02-20',100,'done',false,false,null,null),
('E043',2,45,46,35,'medium','2026-02-01','2026-04-30',45,null,62,'on_track',false,false,null,null),
('E043',3,47,48,25,'medium','2026-02-01','2026-03-31',30,'2026-03-29',100,'done',false,false,null,null),
('E044',1,51,52,30,'high','2026-01-15','2026-02-23',20,'2026-03-05',100,'done',false,false,null,8),
('E044',2,45,46,30,'medium','2026-03-01','2026-05-28',45,'2026-06-18',100,'done',false,false,null,34),
('E044',3,49,50,20,'medium','2026-03-01','2026-06-26',60,'2026-06-17',100,'done',false,false,null,null),
('E044',4,47,48,20,'low','2026-03-01','2026-04-28',30,'2026-04-21',100,'done',false,false,null,null),
('E046',1,45,46,40,'high','2026-04-01','2026-06-28',45,null,65,'on_track',false,false,null,null),
('E046',2,49,50,35,'medium','2026-04-01','2026-07-27',60,'2026-08-16',100,'done',false,false,null,5),
('E046',3,47,48,25,'medium','2026-04-01','2026-05-29',30,null,35,'blocked',false,false,null,24),
('E051',1,53,54,40,'high','2026-02-01','2026-03-12',20,'2026-03-05',100,'done',false,false,null,null),
('E051',2,55,56,35,'medium','2026-01-15','2026-03-14',30,'2026-03-07',100,'done',false,false,null,null),
('E051',3,57,58,25,'medium','2026-01-15','2026-04-23',50,'2026-05-03',100,'done',false,false,null,23),
('E052',1,57,58,40,'high','2026-01-15','2026-04-23',50,null,39,'blocked',false,false,null,44),
('E052',2,55,56,35,'medium','2026-04-01','2026-05-29',30,'2026-05-23',100,'done',false,false,null,null),
('E052',3,53,54,25,'medium','2026-04-01','2026-05-10',20,'2026-05-09',100,'done',false,false,null,null),
('E053',1,53,54,40,'high','2026-02-01','2026-03-12',20,'2026-03-06',100,'done',false,false,null,null),
('E053',2,55,56,35,'medium','2026-02-01','2026-03-31',30,'2026-04-09',100,'done',false,false,null,34),
('E053',3,57,58,25,'low','2026-01-15','2026-04-23',50,'2026-04-13',100,'done',false,false,null,null)
  ) v(code, idx, ti, me, weight, priority, st, du, est, comp, progress, status, stretch, cross_team, cn, lr);

  insert into public.goals (id, cycle_id, employee_id, title, metric, weight, priority, start_date, due_date, estimate_days,
    completed_at, progress, status, is_stretch, cross_team, cross_team_note, late_reason)
  select g.id, v_annual, e.id, t[g.ti], t[g.me], g.weight, g.priority, g.st::date, g.du::date, g.est,
    g.comp::date, g.progress, g.status::public.goal_status, g.stretch, g.cross_team, t[g.cn], t[g.lr]
  from tmp_goals g join public.employees e on e.code = g.code;

  insert into public.check_ins (cycle_id, employee_id, author_id, held_on, mood, highlights, blockers, next_steps)
  select v_annual, e.id, a.id, v.d::date, v.mood, t[v.hi], t[v.bl], t[v.ns]
  from (values
('E002','E001','2026-03-20',3,59,null,60),
('E002','E001','2026-05-22',2,61,null,62),
('E002','E001','2026-08-21',3,63,null,60),
('E002','E001','2026-10-23',4,64,null,65),
('E003','E002','2026-03-20',3,66,null,60),
('E003','E002','2026-05-22',3,63,25,65),
('E003','E002','2026-08-21',3,66,null,62),
('E003','E002','2026-10-23',3,59,null,62),
('E010','E001','2026-03-20',4,67,null,62),
('E010','E001','2026-05-22',4,64,null,65),
('E010','E001','2026-08-21',4,63,null,65),
('E010','E001','2026-10-23',4,59,null,62),
('E011','E010','2026-03-20',5,61,null,62),
('E011','E010','2026-05-22',4,64,null,65),
('E011','E010','2026-08-21',3,64,null,65),
('E011','E010','2026-10-23',3,59,null,68),
('E012','E010','2026-03-20',3,59,null,65),
('E012','E010','2026-05-22',4,67,null,60),
('E012','E010','2026-08-21',5,63,null,60),
('E012','E010','2026-10-23',4,59,25,62),
('E013','E010','2026-03-20',3,59,null,65),
('E013','E010','2026-05-22',3,61,25,62),
('E013','E010','2026-08-21',3,59,null,60),
('E013','E010','2026-10-23',4,64,44,65),
('E014','E010','2026-03-20',4,64,null,65),
('E014','E010','2026-05-22',3,66,null,68),
('E014','E010','2026-08-21',3,66,null,68),
('E014','E010','2026-10-23',3,66,null,60),
('E015','E010','2026-03-20',2,59,null,60),
('E015','E010','2026-05-22',4,66,24,62),
('E015','E010','2026-08-21',2,64,null,65),
('E015','E010','2026-10-23',2,63,null,65),
('E016','E010','2026-03-20',4,67,null,65),
('E016','E010','2026-05-22',4,63,null,60),
('E016','E010','2026-08-21',2,61,null,60),
('E016','E010','2026-10-23',4,67,null,62),
('E017','E010','2026-03-20',2,64,null,62),
('E017','E010','2026-05-22',2,61,24,68),
('E017','E010','2026-08-21',2,63,35,65),
('E017','E010','2026-10-23',3,67,null,65),
('E018','E010','2026-11-14',2,64,null,62),
('E020','E001','2026-03-20',4,67,null,68),
('E020','E001','2026-05-22',4,67,35,62),
('E020','E001','2026-08-21',3,59,null,68),
('E020','E001','2026-10-23',3,63,null,68),
('E021','E010','2026-03-20',3,61,null,65),
('E021','E010','2026-05-22',4,59,44,68),
('E021','E020','2026-08-21',4,66,null,60),
('E021','E020','2026-10-23',5,59,null,65),
('E022','E020','2026-03-20',5,66,24,68),
('E022','E020','2026-05-22',2,67,35,65),
('E022','E020','2026-08-21',4,67,null,65),
('E022','E020','2026-10-23',5,59,null,60),
('E023','E020','2026-03-20',3,63,null,60),
('E023','E020','2026-05-22',4,59,null,60),
('E023','E020','2026-08-21',2,66,null,62),
('E023','E020','2026-10-23',2,64,null,68),
('E024','E020','2026-03-20',3,67,25,68),
('E024','E020','2026-05-22',1,67,null,62),
('E024','E020','2026-08-21',3,61,44,65),
('E024','E020','2026-10-23',3,59,null,68),
('E030','E001','2026-03-20',3,67,null,60),
('E030','E001','2026-05-22',2,63,null,62),
('E030','E001','2026-08-21',2,67,null,65),
('E030','E001','2026-10-23',2,63,null,65),
('E031','E030','2026-03-20',3,59,null,62),
('E031','E030','2026-05-22',3,64,null,65),
('E031','E030','2026-08-21',2,64,null,68),
('E031','E030','2026-10-23',2,66,35,68),
('E032','E030','2026-03-20',3,67,null,65),
('E032','E030','2026-05-22',3,61,null,65),
('E032','E030','2026-08-21',4,59,null,65),
('E032','E030','2026-10-23',4,61,null,65),
('E033','E030','2026-03-20',2,66,null,62),
('E033','E030','2026-05-22',3,64,25,65),
('E033','E030','2026-08-21',3,67,null,65),
('E033','E030','2026-10-23',3,64,null,68),
('E034','E030','2026-03-20',2,64,null,65),
('E034','E030','2026-05-22',2,67,null,68),
('E034','E030','2026-08-21',2,64,null,62),
('E034','E030','2026-10-23',3,67,null,62),
('E035','E030','2026-03-20',2,64,35,68),
('E035','E030','2026-05-22',3,63,25,60),
('E035','E030','2026-08-21',3,64,24,68),
('E035','E030','2026-10-23',2,67,null,60),
('E036','E030','2026-03-20',3,63,25,65),
('E036','E030','2026-05-22',2,66,null,65),
('E036','E030','2026-08-21',3,61,null,62),
('E036','E030','2026-10-23',3,59,null,62),
('E040','E001','2026-03-20',4,61,null,62),
('E040','E001','2026-05-22',3,61,null,62),
('E040','E001','2026-08-21',3,59,null,65),
('E040','E001','2026-10-23',3,67,null,62),
('E041','E040','2026-03-20',3,61,null,60),
('E041','E040','2026-05-22',2,63,24,65),
('E041','E040','2026-08-21',4,66,null,62),
('E041','E040','2026-10-23',2,59,null,62),
('E042','E040','2026-03-20',3,61,null,68),
('E042','E040','2026-05-22',3,61,null,62),
('E042','E040','2026-08-21',4,63,null,68),
('E042','E040','2026-10-23',4,63,35,68),
('E043','E040','2026-03-20',5,63,25,65),
('E043','E040','2026-05-22',3,67,null,60),
('E043','E040','2026-08-21',3,61,25,68),
('E043','E040','2026-10-23',4,67,null,60),
('E044','E040','2026-03-20',3,59,null,60),
('E044','E040','2026-05-22',4,64,null,68),
('E044','E040','2026-08-21',4,66,null,62),
('E044','E040','2026-10-23',3,59,35,65),
('E046','E040','2026-03-20',4,63,35,65),
('E046','E040','2026-05-22',3,64,44,65),
('E046','E040','2026-08-21',4,67,null,68),
('E046','E040','2026-10-23',4,64,null,68),
('E051','E050','2026-03-20',3,59,null,68),
('E051','E050','2026-05-22',3,66,null,60),
('E051','E050','2026-08-21',3,63,null,60),
('E051','E050','2026-10-23',4,67,null,65),
('E052','E050','2026-03-20',3,64,null,60),
('E052','E050','2026-05-22',3,59,24,60),
('E052','E050','2026-08-21',2,61,null,68),
('E052','E050','2026-10-23',4,61,null,60),
('E053','E050','2026-03-20',2,66,null,65),
('E053','E050','2026-05-22',4,66,35,62),
('E053','E050','2026-08-21',3,66,24,62),
('E053','E050','2026-10-23',4,67,25,65)
  ) v(code, au, d, mood, hi, bl, ns)
  join public.employees e on e.code = v.code
  join public.employees a on a.code = v.au;

  insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status, overall_comment, submitted_at)
  select v_annual, e.id, r.id, v.kind::public.review_kind, v.st::public.review_status, t[v.ov], v.at::timestamptz
  from (values
('E002','E002','self','submitted',69,'2026-11-14 10:00+07'),
('E002','E001','manager','submitted',70,'2026-11-17 16:00+07'),
('E003','E003','self','submitted',78,'2026-11-05 10:00+07'),
('E003','E002','manager','submitted',70,'2026-11-11 16:00+07'),
('E010','E010','self','draft',83,null),
('E010','E001','manager','submitted',70,'2026-11-18 16:00+07'),
('E011','E011','self','submitted',78,'2026-11-08 10:00+07'),
('E011','E010','manager','submitted',85,'2026-11-11 16:00+07'),
('E012','E010','manager','submitted',85,'2026-11-12 16:00+07'),
('E013','E013','self','submitted',83,'2026-11-07 10:00+07'),
('E013','E010','manager','submitted',70,'2026-11-24 16:00+07'),
('E014','E014','self','submitted',78,'2026-11-11 10:00+07'),
('E014','E010','manager','submitted',70,'2026-11-21 16:00+07'),
('E015','E010','manager','submitted',70,'2026-11-08 16:00+07'),
('E016','E016','self','submitted',78,'2026-11-09 10:00+07'),
('E016','E010','manager','submitted',70,'2026-11-20 16:00+07'),
('E017','E017','self','submitted',83,'2026-11-18 10:00+07'),
('E017','E010','manager','submitted',93,'2026-11-10 16:00+07'),
('E018','E018','self','submitted',83,'2026-11-23 10:00+07'),
('E018','E010','manager','submitted',70,'2026-11-25 16:00+07'),
('E020','E020','self','submitted',83,'2026-11-22 10:00+07'),
('E020','E001','manager','submitted',70,'2026-11-17 16:00+07'),
('E021','E021','self','submitted',78,'2026-11-09 10:00+07'),
('E021','E020','manager','submitted',70,'2026-11-18 16:00+07'),
('E021','E010','manager','submitted',70,'2026-11-20 11:00+07'),
('E022','E020','manager','submitted',70,'2026-11-11 16:00+07'),
('E023','E023','self','submitted',83,'2026-11-22 10:00+07'),
('E023','E020','manager','submitted',70,'2026-11-17 16:00+07'),
('E024','E024','self','submitted',78,'2026-11-10 10:00+07'),
('E024','E020','manager','submitted',70,'2026-11-12 16:00+07'),
('E030','E001','manager','submitted',70,'2026-11-12 16:00+07'),
('E031','E030','manager','submitted',93,'2026-11-24 16:00+07'),
('E032','E032','self','submitted',69,'2026-11-16 10:00+07'),
('E032','E030','manager','submitted',85,'2026-11-12 16:00+07'),
('E033','E030','manager','submitted',70,'2026-11-12 16:00+07'),
('E034','E034','self','draft',78,null),
('E034','E030','manager','submitted',70,'2026-11-10 16:00+07'),
('E035','E030','manager','submitted',70,'2026-11-21 16:00+07'),
('E036','E036','self','submitted',69,'2026-11-24 10:00+07'),
('E036','E030','manager','submitted',70,'2026-11-13 16:00+07'),
('E040','E040','self','submitted',69,'2026-11-18 10:00+07'),
('E040','E001','manager','submitted',70,'2026-11-23 16:00+07'),
('E041','E041','self','submitted',69,'2026-11-11 10:00+07'),
('E041','E040','manager','draft',70,null),
('E042','E042','self','submitted',83,'2026-11-22 10:00+07'),
('E042','E040','manager','draft',70,null),
('E043','E043','self','submitted',69,'2026-11-14 10:00+07'),
('E044','E044','self','submitted',83,'2026-11-16 10:00+07'),
('E046','E046','self','submitted',83,'2026-11-07 10:00+07'),
('E051','E051','self','submitted',78,'2026-11-16 10:00+07'),
('E052','E052','self','submitted',83,'2026-11-12 10:00+07'),
('E053','E053','self','submitted',83,'2026-11-22 10:00+07')
  ) v(code, rev, kind, st, ov, at)
  join public.employees e on e.code = v.code
  join public.employees r on r.code = v.rev;

  -- One row per review: scores and comment ids packed as arrays, in order g1..gN then competencies.
  insert into public.review_scores (review_id, goal_id, competency_id, score, comment)
  select rv.id, g.id, c.id, it.score, t[it.cm]
  from (values
('E002','E002','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{5,3,5,4,5,5,4,5}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E002','E001','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,4,3,4,3,4,4}','{71,71,72,73,74,75,76,77}'),
('E003','E003','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{3,4,4,4,3,4,5,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E003','E002','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{2,3,4,4,3,3,4,4}','{79,80,71,81,82,75,76,77}'),
('E010','E010','self','{g1,OWN,COL}','{3,5,3}','{NULL,NULL,NULL}'),
('E010','E001','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,4,4,4,4,3,4,3}','{72,71,71,72,81,74,75,76,84}'),
('E011','E011','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{5,4,5,5,5,4,5,5,3}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E011','E010','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,3,4,3,4,4,4,4,4}','{71,80,71,86,81,74,87,76,77}'),
('E012','E010','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{3,3,4,4,4,4,3,4,4}','{80,86,72,71,81,74,75,76,77}'),
('E013','E013','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,3,4,4,4,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E013','E010','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{3,2,3,3,3,3,3,2}','{86,88,86,73,82,75,89,90}'),
('E014','E014','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,5,4,3,4,4,5,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E014','E010','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{3,3,3,2,3,3,4,3,3}','{80,80,80,79,73,82,87,89,84}'),
('E015','E010','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{2,3,2,2,3,2,3,2}','{79,86,88,91,82,92,89,90}'),
('E016','E016','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,5,3,4,5,4,4,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E016','E010','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{2,2,2,3,2,4,3,3,3}','{88,79,88,80,91,74,75,89,84}'),
('E017','E017','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{2,3,3,3,3,3,3,1}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E017','E010','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{2,2,1,2,2,2,2,2}','{88,79,94,91,95,92,96,90}'),
('E018','E018','self','{g1,g2,OWN,COL,COM,PRB,LRN}','{3,4,4,4,3,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E018','E010','manager','{g1,g2,OWN,COL,COM,PRB,LRN}','{2,2,3,2,2,2,2}','{79,88,73,95,92,96,90}'),
('E020','E020','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{3,4,4,4,4,4,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E020','E001','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{5,4,4,3,4,4,4,4}','{97,72,72,73,74,87,76,77}'),
('E021','E021','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{5,5,4,4,4,4,5,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E021','E020','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,3,4,3,3,5,4,4,4}','{71,80,72,80,73,98,87,76,77}'),
('E021','E010','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{3,3,4,4,3,3,3,4,2}','{80,86,71,71,73,82,75,76,90}'),
('E022','E020','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,4,5,5,4,4,4}','{71,72,71,99,98,87,76,77}'),
('E023','E023','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,3,4,4,4,3,3,3,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E023','E020','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{3,4,3,3,3,4,4,3,3}','{86,71,86,80,73,74,87,89,84}'),
('E024','E024','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,3,4,3,3,4,3,3}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E024','E020','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{2,3,2,3,3,3,3,2}','{88,80,79,73,82,75,89,90}'),
('E030','E001','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,3,3,4,3,3,4,3}','{71,80,80,81,82,75,76,84}'),
('E031','E030','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,3,4,3,3,4,4,4}','{71,86,71,73,82,87,76,77}'),
('E032','E032','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,5,5,4,5,5,4,5}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E032','E030','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{5,5,5,5,5,5,5,5}','{97,97,100,99,98,101,102,103}'),
('E033','E030','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,4,5,4,4,5,4,5}','{71,71,71,100,81,74,101,76,103}'),
('E034','E034','self','{g1,OWN,COL}','{3,4,3}','{NULL,NULL,NULL}'),
('E034','E030','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,4,4,4,4,4,4}','{71,71,71,81,74,87,76,77}'),
('E035','E030','manager','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{5,5,5,5,5,5,5,5}','{100,97,100,99,98,101,102,103}'),
('E036','E036','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,4,4,4,4,4,4,3}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E036','E030','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{5,5,5,4,4,5,4,4,5}','{97,100,100,72,81,98,87,76,103}'),
('E040','E040','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,3,4,4,3,3,4,3}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E040','E001','manager','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,3,3,3,4,3,3,4,3}','{72,80,80,80,81,82,75,76,84}'),
('E041','E041','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{3,3,4,3,2,3,3,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E041','E040','manager','{g1,OWN,COL}','{3,3,3}','{80,73,82}'),
('E042','E042','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{4,4,4,5,4,5,3,3,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E042','E040','manager','{g1,OWN,COL}','{5,3,5}','{97,73,98}'),
('E043','E043','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,4,3,5,3,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E044','E044','self','{g1,g2,g3,g4,OWN,COL,COM,PRB,LRN}','{3,4,4,4,4,4,4,4,5}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E046','E046','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{3,3,4,3,4,3,4,3}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E051','E051','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{5,4,4,3,3,4,5,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E052','E052','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,3,4,3,4,4,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}'),
('E053','E053','self','{g1,g2,g3,OWN,COL,COM,PRB,LRN}','{4,4,4,4,5,4,4,4}','{NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL}')
  ) v(code, rev, kind, items, scores, cms)
  cross join lateral unnest(v.items::text[], v.scores::int[], v.cms::int[]) as it(item, score, cm)
  join public.employees e on e.code = v.code
  join public.employees r on r.code = v.rev
  join public.reviews rv on rv.cycle_id = v_annual and rv.employee_id = e.id and rv.reviewer_id = r.id and rv.kind = v.kind::public.review_kind
  left join tmp_goals g on it.item like 'g%' and g.code = v.code and g.idx::text = substr(it.item, 2)
  left join public.competencies c on c.code = it.item;

  insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details, published_at)
  select v_mid, e.id, v.score, v.rating, true,
    jsonb_build_object(
      'goal_score', v.g, 'competency_score', v.c, 'adjusted', false,
      'label', (array['Unsatisfactory','Needs improvement','Meets expectations','Exceeds expectations','Outstanding'])[v.rating],
      'summary', t[v.sm],
      'competencies', (select jsonb_agg(jsonb_build_object('name', c.name, 'score', x.cs[c.sort_order]) order by c.sort_order) from public.competencies c)
    ),
    '2026-07-15 09:00:00+07'
  from (values
('E002',3.35,3,3.14,3.73,104,'{3,4,4,4,4}'),
('E003',3.67,4,3.86,3.55,104,'{3,4,4,3,4}'),
('E010',3.88,4,3.98,3.82,104,'{4,4,4,4,4}'),
('E011',4.17,4,4.19,4.05,105,'{5,4,5,5,4}'),
('E012',4.56,5,4.24,4.86,105,'{4,4,4,5,5}'),
('E013',3.25,3,3.12,3.06,104,'{3,4,4,3,4}'),
('E014',3.23,3,3.17,3.09,104,'{4,4,4,4,4}'),
('E015',2.97,3,2.7,3.22,104,'{3,3,3,4,3}'),
('E016',3.64,4,3.64,3.23,104,'{3,3,4,3,3}'),
('E017',2.27,2,2.53,2.09,106,'{3,2,2,3,2}'),
('E020',3.93,4,3.89,3.81,104,'{4,4,4,5,4}'),
('E021',3.72,4,3.41,3.36,104,'{4,4,4,4,4}'),
('E022',3.94,4,4.05,3.76,104,'{4,5,4,4,4}'),
('E023',3.09,3,3.03,3.47,104,'{4,3,3,4,3}'),
('E024',2.76,3,2.77,2.68,104,'{3,3,2,3,4}'),
('E030',3.4,3,3.75,3.24,104,'{4,2,3,4,3}'),
('E031',2.81,3,3.2,2.59,106,'{3,2,3,2,2}'),
('E032',3.98,4,3.81,4.07,105,'{4,5,4,5,4}'),
('E033',2.84,3,2.97,2.58,104,'{3,3,3,3,4}'),
('E034',2.81,3,3.27,3.23,104,'{3,3,3,3,3}'),
('E035',3.29,3,3.48,3.33,104,'{4,3,4,4,4}'),
('E036',3.28,3,2.85,3.38,104,'{4,3,3,3,3}'),
('E040',3.32,3,3.41,3.23,104,'{3,5,4,3,4}'),
('E041',3.38,3,3.3,3.32,104,'{2,3,3,5,3}'),
('E042',3.76,4,3.67,3.7,104,'{3,3,3,5,4}'),
('E043',3.65,4,3.37,3.43,104,'{3,3,4,4,3}'),
('E044',4.13,4,4.3,4.23,104,'{4,3,4,4,3}'),
('E045',2.85,3,2.96,2.68,104,'{3,2,2,3,3}'),
('E046',3.17,3,3.2,2.88,104,'{3,4,3,4,3}'),
('E050',3.53,4,3.83,3.48,104,'{4,3,3,3,3}'),
('E051',3.48,3,3.32,3.52,104,'{4,3,4,4,3}'),
('E052',3.31,3,3.63,3.26,104,'{3,3,3,3,3}'),
('E053',3.71,4,3.35,3.97,104,'{3,4,4,4,4}')
  ) v(code, score, rating, g, c, sm, cs_txt)
  cross join lateral (select v.cs_txt::int[] as cs) x
  join public.employees e on e.code = v.code;

  insert into public.reminders (cycle_id, to_employee_id, message, sent_by, sent_at)
  select v_annual, (select id from public.employees where code = 'E040'),
    'Reminder: 6 manager reviews for Customer Success were due on 28 Nov 2026.',
    (select id from public.employees where code = 'E002'), '2026-11-29 09:15+07';

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details, at)
  select hr.id, v.action, v.entity,
    case when v.entity = 'cycle' then v_annual else (select id from public.employees where code = v.target) end,
    v.details::jsonb, v.at::timestamptz
  from (values
    ('cycle.status', 'cycle', null, '{"from":"active","to":"reviewing"}', '2026-11-01 09:00+07'),
    ('participant.extended', 'employee', 'E046', '{"deadline":"2026-12-05","reason":"Manager on leave 24-27 Nov"}', '2026-11-24 14:30+07'),
    ('reminder.sent', 'employee', 'E040', '{"count":6}', '2026-11-29 09:15+07')
  ) v(action, entity, target, details, at)
  cross join (select id from public.employees where code = 'E002') hr;
end
$fn$;

-- HR can reset the demo from the app so every reviewer starts from the same state.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_hr() then
    raise exception 'Only HR can reset the demo' using errcode = '42501';
  end if;
  perform private.load_demo();
end $$;

revoke execute on function private.load_demo() from public;
grant execute on function public.reset_demo() to authenticated;

select private.load_demo();
