-- HR can close the review step without waiting for everyone: people whose review isn't
-- in are excluded with this reason. They get no rating this cycle (no score, not ranked),
-- and it's recorded who closed it and why. Reversible until calibration starts.
alter type public.participant_reason add value if not exists 'not_reviewed';
