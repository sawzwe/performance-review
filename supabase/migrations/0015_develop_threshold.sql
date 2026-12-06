-- "To work on" threshold: a competency the manager scored below this is shown as
-- something to work on next cycle. A business setting, so it lives on the cycle (like
-- the goal weight) and HR sets it. Default 3.5: "Meets" (3) is fine, but not a strength.
alter table public.cycles
  add column if not exists develop_below numeric(2,1) not null default 3.5
  check (develop_below between 1 and 5);
