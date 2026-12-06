-- Potential: the manager's view of how far someone can grow (1 Low, 2 Medium, 3 High),
-- given in the manager review next to the evidence (past results, this year's goals,
-- learning, peers). It drives the 9-box (performance x potential) and is discussed in
-- calibration. It never changes the score. Required to submit a manager review.
alter table public.reviews add column if not exists potential smallint check (potential between 1 and 3);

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

-- Demo: potential for the manager reviews already in, from the same evidence a manager
-- sees (results trend over the years, their Learning & growth score, stretch goals).
create or replace function private.demo_potential() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.reviews r set potential = x.p
  from (
    select r2.id,
      case
        when coalesce(lrn.score, 3) >= 4 and (coalesce(tr.delta, 0) >= 0.1 or st.stretch) then 3
        when coalesce(lrn.score, 3) <= 2 or coalesce(tr.delta, 0) <= -0.25 then 1
        when coalesce(tr.delta, 0) < -0.1 then 1
        else 2
      end as p
    from public.reviews r2
    join public.cycles c on c.id = r2.cycle_id and c.status = 'reviewing'
    left join lateral (
      select s.score from public.review_scores s join public.competencies k on k.id = s.competency_id
      where s.review_id = r2.id and k.code = 'LRN') lrn on true
    left join lateral (
      select max(res.final_score) filter (where cy.name = 'Mid-Year Review 2026')
           - max(res.final_score) filter (where cy.name = 'Annual Review 2024') as delta
      from public.results res join public.cycles cy on cy.id = res.cycle_id
      where res.employee_id = r2.employee_id) tr on true
    left join lateral (
      select bool_or(g.is_stretch) as stretch from public.goals g
      where g.cycle_id = r2.cycle_id and g.employee_id = r2.employee_id) st on true
    where r2.kind = 'manager' and r2.status = 'submitted' and r2.potential is null
  ) x
  where r.id = x.id;
end $$;
revoke execute on function private.demo_potential() from public;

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
end $$;
grant execute on function public.reset_demo() to authenticated;

select private.demo_potential();
