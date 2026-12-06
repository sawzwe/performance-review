-- Upward reviews, part 1 of 2: the new review kind (run on its own first).
alter type public.review_kind add value if not exists 'upward';
