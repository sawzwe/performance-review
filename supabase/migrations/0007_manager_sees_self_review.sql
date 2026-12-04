-- A manager can read the self review of someone they review, once it is submitted
-- (never a draft), so they can see the employee's own view next to each item.
drop policy if exists "reviewers see submitted self reviews" on public.reviews;
create policy "reviewers see submitted self reviews" on public.reviews for select to authenticated
  using (kind = 'self' and status = 'submitted' and private.reviews_in_cycle(cycle_id, employee_id));

drop policy if exists "reviewers see scores of submitted self reviews" on public.review_scores;
create policy "reviewers see scores of submitted self reviews" on public.review_scores for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id
                 and r.kind = 'self' and r.status = 'submitted'
                 and private.reviews_in_cycle(r.cycle_id, r.employee_id)));
