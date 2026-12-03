-- Requirement change, part 1 of 2: two new cycle stages.
-- Run this file on its own first: Postgres can't use a new enum value
-- in the same transaction that adds it.
alter type public.cycle_status add value if not exists 'calibrating' after 'reviewing';
alter type public.cycle_status add value if not exists 'locked' after 'calibrating';
