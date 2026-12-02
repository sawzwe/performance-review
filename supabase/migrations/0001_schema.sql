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
