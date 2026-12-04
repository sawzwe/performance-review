-- Managers can nudge their own team (e.g. "please do your self review").
-- Only people they review this cycle or who report to them; always as themselves.
-- They can also see the reminders they sent, so the app can show "Reminded today".
drop policy if exists "managers remind their team" on public.reminders;
create policy "managers remind their team" on public.reminders for insert to authenticated
  with check (
    sent_by = private.my_employee_id()
    and to_employee_id <> private.my_employee_id()
    and (private.reviews_in_cycle(cycle_id, to_employee_id)
         or exists (select 1 from public.employees e where e.id = to_employee_id and e.manager_id = private.my_employee_id()))
  );

drop policy if exists "see own reminders" on public.reminders;
create policy "see own reminders" on public.reminders for select to authenticated
  using (private.is_hr() or to_employee_id = private.my_employee_id() or sent_by = private.my_employee_id());
