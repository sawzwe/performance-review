-- Weights are no longer typed in: a goal counts by its priority (High 3, Medium 2, Low 1)
-- in the goals score. So changing an agreed goal's priority (not its weight) sends it
-- back to the manager. Rewrites the 0011 trigger function in place.
do $$
declare
  d text;
begin
  select pg_get_functiondef('private.goal_approval_guard()'::regprocedure) into d;
  d := replace(d, '(new.title, new.metric, new.weight, new.due_date) is distinct from (old.title, old.metric, old.weight, old.due_date)',
                  '(new.title, new.metric, new.priority, new.due_date) is distinct from (old.title, old.metric, old.priority, old.due_date)');
  execute d;
end $$;
