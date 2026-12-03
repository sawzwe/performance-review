-- Checks for the calibration requirement change (run after local-db.sh).
\set ON_ERROR_STOP 0
create or replace function pg_temp.as_user(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', (select id::text from auth.users where email = p_email), false);
end $$;
\set cyc '(select id from cycles where status = ''reviewing'' limit 1)'

\echo '--- 1. HR cannot start calibration while reviews are missing (expect error)'
select pg_temp.as_user('hr@example.com'); set role authenticated;
select advance_cycle(:cyc, 'calibrating');
reset role;

\echo '--- (setup: pretend all reviews are done, snapshot ratings for everyone)'
create temp table c as select id from cycles where status = 'reviewing';
grant select on c to authenticated;
update cycles set status = 'calibrating' where id = (select id from c);
insert into calibration_ratings (cycle_id, employee_id, reviewer_id, final_score, rating)
select p.cycle_id, p.employee_id, p.reviewer_id, 3.5, 3 from participants p where p.cycle_id = (select id from c) and not p.excluded;

\echo '--- 2. Krit (manager) sees other teams, but not himself and not peer managers he does not review'
select pg_temp.as_user('krit@lotusridge.test'); set role authenticated;
select (select count(*) from calibration_ratings) visible,
       (select count(*) from calibration_ratings r join employees e on e.id = r.employee_id where e.email = 'krit@lotusridge.test') own_row,
       (select count(*) from calibration_ratings r join employees e on e.id = r.employee_id where e.email = 'anan@lotusridge.test') anan_row,
       (select count(*) from calibration_ratings r join employees e on e.id = r.employee_id where e.email = 'korn@lotusridge.test') korn_other_team;
\echo '--- 3. Krit signs off (expect INSERT 0 1)'
insert into calibration_signoffs (cycle_id, manager_id) values ((select id from c), (select employee_id from profiles where user_id = auth.uid()));
reset role;

\echo '--- 4. Thanakorn (employee) sees nothing and cannot sign off (expect 0, then RLS error)'
select pg_temp.as_user('thanakorn@lotusridge.test'); set role authenticated;
select count(*) employee_visible from calibration_ratings;
insert into calibration_signoffs (cycle_id, manager_id) values ((select id from c), (select employee_id from profiles where user_id = auth.uid()));
reset role;

\echo '--- 5. HR cannot lock while managers have not signed off (expect error with a count)'
select pg_temp.as_user('hr@example.com'); set role authenticated;
select advance_cycle((select id from c), 'locked');
reset role;

\echo '--- 6. HR cannot publish straight from calibrating (expect error)'
select pg_temp.as_user('hr@example.com'); set role authenticated;
select publish_cycle((select id from c), '[]'::jsonb);
reset role;

\echo '--- (setup: everyone signs off)'
insert into calibration_signoffs (cycle_id, manager_id)
select distinct (select id from c), m from participants p, unnest(array[p.reviewer_id, p.secondary_reviewer_id]) m
where p.cycle_id = (select id from c) and not p.excluded and m is not null on conflict do nothing;

\echo '--- 7. HR locks (expect locked)'
select pg_temp.as_user('hr@example.com'); set role authenticated;
select advance_cycle((select id from c), 'locked');
\echo '--- 8. After lock, HR cannot change a score (expect RLS error)'
insert into adjustments (cycle_id, employee_id, raw_score, suggested_score, final_score, decision, reason, decided_by)
select (select id from c), employee_id, 3, 3, 4, 'override', 'too late', employee_id from participants where cycle_id = (select id from c) limit 1;
reset role;

\echo '--- 9. Before publish, Thanakorn still has no result for this cycle (expect 0)'
select pg_temp.as_user('thanakorn@lotusridge.test'); set role authenticated;
select count(*) own_results_this_cycle from results where cycle_id = (select id from c);
reset role;

\echo '--- 10. HR publishes from locked (expect a count)'
select pg_temp.as_user('hr@example.com'); set role authenticated;
select publish_cycle((select id from c), (select jsonb_agg(jsonb_build_object('employee_id', employee_id, 'final_score', 3.5, 'rating', 3, 'rankable', true)) from participants where cycle_id = (select id from c) and not excluded));
reset role;
