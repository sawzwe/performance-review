-- Upward reviews, part 2 of 2: direct reports review their manager on five leadership
-- questions. Anonymous for everyone, HR included: nobody can read one person's answers;
-- the manager (after results are published) and HR see only averages, and only once 3 or
-- more reports have answered. It never changes anyone's score.

-- 1. Reviews: allow the kind, and only between a person and their manager.
alter table public.reviews drop constraint if exists reviews_check;
alter table public.reviews add constraint reviews_check
  check (kind = 'manager' or (kind = 'self' and reviewer_id = employee_id)
         or (kind in ('peer', 'upward') and reviewer_id <> employee_id));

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
                                         and a.peer_id = private.my_employee_id()))
         or (kind = 'upward' and exists (select 1 from public.employees me
                                         where me.id = private.my_employee_id() and me.manager_id = reviews.employee_id)))
  );

-- HR sees every review except upward ones: who wrote what about their manager stays private.
drop policy if exists "see reviews" on public.reviews;
create policy "see reviews" on public.reviews for select to authenticated
  using ((private.is_hr() and kind <> 'upward') or reviewer_id = private.my_employee_id());

-- 2. The answers (five fixed leadership questions, by code).
create table if not exists public.upward_answers (
  review_id uuid not null references public.reviews(id) on delete cascade,
  item text not null check (item in ('goals', 'support', 'feedback', 'fair', 'open')),
  score int not null check (score between 1 and 5),
  comment text,
  primary key (review_id, item)
);
alter table public.upward_answers enable row level security;
drop policy if exists "write own upward answers" on public.upward_answers;
create policy "write own upward answers" on public.upward_answers for all to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.reviewer_id = private.my_employee_id()
                 and r.kind = 'upward' and r.status = 'draft' and private.cycle_status_of(r.cycle_id) = 'reviewing'))
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.reviewer_id = private.my_employee_id()
                 and r.kind = 'upward' and r.status = 'draft' and private.cycle_status_of(r.cycle_id) = 'reviewing'));
drop policy if exists "read own upward answers" on public.upward_answers;
create policy "read own upward answers" on public.upward_answers for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.reviewer_id = private.my_employee_id()));

-- 3. Submit: upward reviews need all five questions answered (1s and 5s need a comment).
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

  if v_r.kind = 'upward' then
    select count(*), count(*) filter (where score in (1, 5) and coalesce(trim(comment), '') = '')
      into v_comp_scores, v_extreme_no_comment
    from public.upward_answers where review_id = p_review;
    if v_comp_scores < 5 then
      raise exception 'Answer all 5 questions before submitting (% of 5)', v_comp_scores;
    end if;
    if v_extreme_no_comment > 0 then
      raise exception 'Ratings of 1 or 5 need a comment explaining why (% missing)', v_extreme_no_comment;
    end if;
    update public.reviews set status = 'submitted', submitted_at = now(), updated_at = now() where id = p_review;
    -- No audit row naming the reviewer for upward reviews: anonymity.
    return;
  end if;

  if v_r.kind = 'manager' then
    v_self_deadline := private.self_deadline_of(v_r.cycle_id);
    if current_date <= v_self_deadline and not exists (
      select 1 from public.reviews s where s.cycle_id = v_r.cycle_id and s.employee_id = v_r.employee_id
        and s.kind = 'self' and s.status = 'submitted') then
      raise exception 'SELF_REVIEW_FIRST:%', v_self_deadline;
    end if;
    if v_r.potential is null then
      raise exception 'POTENTIAL_NEEDED';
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

-- 4. Anonymous averages for a manager. HR any time; the manager themself once results are
-- published. Nothing until 3 reports have answered.
create or replace function public.upward_summary(p_cycle uuid, p_manager uuid)
returns table (item text, avg_score numeric, answers int, total int)
language plpgsql stable security definer set search_path = '' as $$
declare v_n int; v_total int;
begin
  if not (private.is_hr() or (p_manager = private.my_employee_id() and private.cycle_status_of(p_cycle) = 'published')) then
    return;
  end if;
  select count(*) into v_n from public.reviews
   where cycle_id = p_cycle and employee_id = p_manager and kind = 'upward' and status = 'submitted';
  select count(*) into v_total from public.employees e
   where e.manager_id = p_manager and (e.end_date is null or e.end_date > current_date);
  if v_n < 3 then
    return query select null::text, null::numeric, v_n, v_total;
    return;
  end if;
  return query
    select a.item, round(avg(a.score)::numeric, 2), count(*)::int, v_total
    from public.reviews r join public.upward_answers a on a.review_id = r.id
    where r.cycle_id = p_cycle and r.employee_id = p_manager and r.kind = 'upward' and r.status = 'submitted'
    group by a.item;
end $$;
grant execute on function public.upward_summary(uuid, uuid) to authenticated;

-- 5. Who has done their upward review (for HR's participation list): done or not, no answers.
create or replace function public.upward_progress(p_cycle uuid)
returns table (reviewer_id uuid, manager_id uuid, done boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.manager_id,
         exists (select 1 from public.reviews r where r.cycle_id = p_cycle and r.reviewer_id = e.id
                   and r.employee_id = e.manager_id and r.kind = 'upward' and r.status = 'submitted')
  from public.participants p join public.employees e on e.id = p.employee_id
  join public.employees m on m.id = e.manager_id
  where p.cycle_id = p_cycle and not p.excluded and private.is_hr()
    and (m.end_date is null or m.end_date > current_date)
$$;
grant execute on function public.upward_progress(uuid) to authenticated;

-- 6. Demo: most reports have already reviewed their manager. The demo logins keep theirs
-- open (Thanakorn and Chanin can review Krit).
create or replace function private.demo_upward() returns void
language plpgsql security definer set search_path = '' as $$
declare v_cycle uuid := (select id from public.cycles where status = 'reviewing' order by period_end desc limit 1);
begin
  if v_cycle is null then return; end if;
  insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status, overall_comment, submitted_at)
  select v_cycle, m.id, e.id, 'upward', 'submitted', null, timestamptz '2026-11-18 10:00+07'
  from public.participants p
  join public.employees e on e.id = p.employee_id
  join public.employees m on m.id = e.manager_id and (m.end_date is null or m.end_date > current_date)
  where p.cycle_id = v_cycle and not p.excluded
    and e.code not in ('E002', 'E010', 'E011', 'E015')
    and (('x' || substr(md5(e.code || 'up'), 1, 2))::bit(8)::int % 10) < 8
  on conflict do nothing;

  -- Each manager has a style (from their code), each report adds a little noise.
  insert into public.upward_answers (review_id, item, score, comment)
  select r.id, q.item, x.score,
         case when x.score = 5 then 'Always makes time for us.' when x.score = 1 then 'Hard to reach when we are stuck.' end
  from public.reviews r
  join public.employees m on m.id = r.employee_id
  join public.employees e on e.id = r.reviewer_id
  cross join (values ('goals'), ('support'), ('feedback'), ('fair'), ('open')) q(item)
  cross join lateral (
    select least(5, greatest(1,
      2 + (('x' || substr(md5(m.code || q.item), 1, 2))::bit(8)::int % 3)
        + (array[-1, 0, 0, 1])[1 + (('x' || substr(md5(e.code || q.item), 1, 2))::bit(8)::int % 4)]
    )) as score
  ) x
  where r.cycle_id = v_cycle and r.kind = 'upward'
    and not exists (select 1 from public.upward_answers a where a.review_id = r.id);
end $$;
revoke execute on function private.demo_upward() from public;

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
  perform private.demo_potential();
  perform private.demo_upward();
end $$;
grant execute on function public.reset_demo() to authenticated;

select private.demo_upward();
