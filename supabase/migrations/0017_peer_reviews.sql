-- Peer reviews, part 2 of 2, plus the self-review rule.
--
-- Peers: when reviews start, each person gets up to 3 teammates (people who share their
-- manager) as peer reviewers. Peers rate competencies only, never goals. Peer scores are
-- context: they never count in the final score. Anonymous: only HR reads who said what;
-- managers and the person see averages, and only once 2+ peers have answered.
--
-- Self-review rule: a manager can't submit a review until the person's self review is in,
-- or the self-review deadline has passed (so a missing self review can't stall the cycle).

-- 1. Self-review deadline (default: a week before the review deadline).
alter table public.cycles add column if not exists self_deadline date;
create or replace function private.self_deadline_of(cyc uuid) returns date
language sql stable security definer set search_path = '' as $$
  select coalesce(self_deadline, review_deadline - 7) from public.cycles where id = cyc
$$;

-- 2. Who reviews whom as a peer.
create table if not exists public.peer_assignments (
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade, -- reviewed
  peer_id uuid not null references public.employees(id) on delete cascade,     -- reviewer
  created_at timestamptz not null default now(),
  primary key (cycle_id, employee_id, peer_id),
  check (employee_id <> peer_id)
);
create index if not exists peer_assignments_peer on public.peer_assignments (cycle_id, peer_id);
alter table public.peer_assignments enable row level security;
drop policy if exists "see own peer assignments" on public.peer_assignments;
create policy "see own peer assignments" on public.peer_assignments for select to authenticated
  using (private.is_hr() or peer_id = private.my_employee_id());
drop policy if exists "hr manages peer assignments" on public.peer_assignments;
create policy "hr manages peer assignments" on public.peer_assignments for all to authenticated
  using (private.is_hr()) with check (private.is_hr());

-- Pick up to 3 teammates (same manager, active, in the cycle) per person. Deterministic,
-- so a reset gives the same pairs. Keeps any pairs already there.
create or replace function private.assign_peers(p_cycle uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  insert into public.peer_assignments (cycle_id, employee_id, peer_id)
  select p_cycle, x.employee_id, x.peer_id from (
    select e.id as employee_id, c.id as peer_id,
           row_number() over (partition by e.id order by md5(e.code || c.code)) as rn
    from public.participants pe
    join public.employees e on e.id = pe.employee_id
    join public.employees c on c.manager_id = e.manager_id and c.id <> e.id
    join public.participants pc on pc.cycle_id = pe.cycle_id and pc.employee_id = c.id and not pc.excluded
    where pe.cycle_id = p_cycle and not pe.excluded and e.manager_id is not null
      and (c.end_date is null or c.end_date > current_date)
  ) x
  where x.rn <= 3
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function private.assign_peers(uuid) from public;

-- Assign peers automatically when a cycle moves into reviews.
create or replace function private.cycle_assign_peers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'reviewing' and old.status is distinct from 'reviewing' then
    perform private.assign_peers(new.id);
  end if;
  return new;
end $$;
drop trigger if exists assign_peers_on_review on public.cycles;
create trigger assign_peers_on_review after update of status on public.cycles
  for each row execute function private.cycle_assign_peers();

-- 3. Reviews: allow the peer kind.
alter table public.reviews drop constraint if exists reviews_check;
alter table public.reviews add constraint reviews_check
  check (kind = 'manager' or (kind = 'self' and reviewer_id = employee_id) or (kind = 'peer' and reviewer_id <> employee_id));

drop policy if exists "start own reviews" on public.reviews;
create policy "start own reviews" on public.reviews for insert to authenticated
  with check (
    reviewer_id = private.my_employee_id()
    and status = 'draft'
    and private.cycle_status_of(cycle_id) = 'reviewing'
    and ((kind = 'self' and employee_id = private.my_employee_id())
         or (kind = 'manager' and private.reviews_in_cycle(cycle_id, employee_id))
         or (kind = 'peer' and exists (select 1 from public.peer_assignments a
                                       where a.cycle_id = reviews.cycle_id and a.employee_id = reviews.employee_id
                                         and a.peer_id = private.my_employee_id())))
  );

-- 4. Submit: peers rate competencies only; managers wait for the self review (or its deadline).
create or replace function public.submit_review(p_review uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_r public.reviews;
  v_goals int; v_goal_scores int; v_comps int; v_comp_scores int; v_extreme_no_comment int;
  v_self_deadline date;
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

  if v_r.kind = 'manager' then
    v_self_deadline := private.self_deadline_of(v_r.cycle_id);
    if current_date <= v_self_deadline and not exists (
      select 1 from public.reviews s where s.cycle_id = v_r.cycle_id and s.employee_id = v_r.employee_id
        and s.kind = 'self' and s.status = 'submitted') then
      raise exception 'SELF_REVIEW_FIRST:%', v_self_deadline;
    end if;
  end if;

  select case when v_r.kind = 'peer' then 0 else count(*) end into v_goals
    from public.goals where cycle_id = v_r.cycle_id and employee_id = v_r.employee_id and approval = 'agreed';
  select count(*) into v_comps from public.competencies;
  select count(goal_id), count(competency_id),
         count(*) filter (where score in (1, 5) and coalesce(trim(comment), '') = '')
    into v_goal_scores, v_comp_scores, v_extreme_no_comment
  from public.review_scores where review_id = p_review;

  if v_r.kind = 'peer' and v_goal_scores > 0 then
    raise exception 'Peer reviews rate competencies only';
  end if;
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
grant execute on function public.submit_review(uuid) to authenticated;

-- 5. Anonymous peer averages per competency. HR always; the person's reviewers (managers)
-- during the cycle; the person themself once results are published. Hidden below 2 answers
-- (except for HR) so no single peer can be identified.
create or replace function public.peer_summary(p_cycle uuid, p_employee uuid)
returns table (competency_id uuid, avg_score numeric, answers int)
language plpgsql stable security definer set search_path = '' as $$
declare v_hr boolean := private.is_hr(); v_n int;
begin
  if not (v_hr or private.reviews_in_cycle(p_cycle, p_employee)
          or (p_employee = private.my_employee_id() and private.cycle_status_of(p_cycle) = 'published')) then
    return;
  end if;
  select count(*) into v_n from public.reviews
   where cycle_id = p_cycle and employee_id = p_employee and kind = 'peer' and status = 'submitted';
  if v_n < 2 and not v_hr then return; end if;
  return query
    select s.competency_id, round(avg(s.score)::numeric, 2), count(*)::int
    from public.reviews r join public.review_scores s on s.review_id = r.id
    where r.cycle_id = p_cycle and r.employee_id = p_employee and r.kind = 'peer' and r.status = 'submitted'
      and s.competency_id is not null
    group by s.competency_id;
end $$;
grant execute on function public.peer_summary(uuid, uuid) to authenticated;

-- 6. Demo: peers for the open cycle, most of them already answered. The demo logins
-- (Krit, Thanakorn, Chanin, Nattaya) keep theirs open so you can try a peer review.
create or replace function private.demo_peers() returns void
language plpgsql security definer set search_path = '' as $$
declare v_cycle uuid := (select id from public.cycles where status = 'reviewing' order by period_end desc limit 1);
begin
  if v_cycle is null then return; end if;
  perform private.assign_peers(v_cycle);

  insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status, overall_comment, submitted_at)
  select a.cycle_id, a.employee_id, a.peer_id, 'peer', 'submitted',
         (array['Easy to work with and always shares what they know.',
                'Reliable. I can count on them when a deadline is close.',
                'Good teammate; could speak up earlier when something is stuck.',
                'Helpful in reviews and handovers.'])[1 + (('x' || substr(md5(pe.code || e.code), 1, 2))::bit(8)::int % 4)],
         timestamptz '2026-11-15 10:00+07' + ((('x' || substr(md5(e.code || pe.code), 1, 2))::bit(8)::int % 10) || ' days')::interval
  from public.peer_assignments a
  join public.employees e on e.id = a.employee_id
  join public.employees pe on pe.id = a.peer_id
  where a.cycle_id = v_cycle
    and pe.code not in ('E002', 'E010', 'E011', 'E015')
    and (('x' || substr(md5(pe.code || '>' || e.code), 1, 2))::bit(8)::int % 10) < 8   -- ~80% answered
  on conflict do nothing;

  -- Scores: near the manager's score (or the self score, or 3), a little generous on average.
  insert into public.review_scores (review_id, competency_id, score, comment)
  select r.id, c.id, x.score,
         case when x.score = 5 then 'A real strength; the team relies on it.'
              when x.score = 1 then 'Hard to work with on this; needs support.' end
  from public.reviews r
  join public.employees pe on pe.id = r.reviewer_id
  join public.employees e on e.id = r.employee_id
  cross join public.competencies c
  cross join lateral (
    select least(5, greatest(1, coalesce(
             (select s.score from public.reviews m join public.review_scores s on s.review_id = m.id
               where m.cycle_id = r.cycle_id and m.employee_id = r.employee_id and m.kind = 'manager'
                 and s.competency_id = c.id order by m.submitted_at nulls last limit 1),
             (select s.score from public.reviews m join public.review_scores s on s.review_id = m.id
               where m.cycle_id = r.cycle_id and m.employee_id = r.employee_id and m.kind = 'self'
                 and s.competency_id = c.id limit 1),
             3)
           + (array[-1, 0, 0, 1, 1])[1 + (('x' || substr(md5(pe.code || e.code || c.code), 1, 2))::bit(8)::int % 5)])) as score
  ) x
  where r.cycle_id = v_cycle and r.kind = 'peer'
    and not exists (select 1 from public.review_scores s where s.review_id = r.id);
end $$;
revoke execute on function private.demo_peers() from public;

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
  perform private.demo_peers();
end $$;
grant execute on function public.reset_demo() to authenticated;

select private.demo_peers();
