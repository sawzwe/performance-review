-- Peer reviews, part 1 of 2: the new review kind.
-- Run on its own first: Postgres can't use a new enum value in the transaction that adds it.
alter type public.review_kind add value if not exists 'peer';
