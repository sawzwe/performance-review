-- Run against a database with the migration + seed loaded.
-- Each block impersonates a demo user and checks what they can see/do.
\set ON_ERROR_STOP 0
create or replace function pg_temp.as_user(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', (select id::text from auth.users where email = p_email), false);
end $$;

\echo '--- HR (nattaya) sees everything'
select pg_temp.as_user('nattaya@lotusridge.test');
set role authenticated;
select (select count(*) from reviews) reviews, (select count(*) from review_scores) scores, (select count(*) from goals) goals, (select count(*) from results) results;
reset role;

\echo '--- Employee thanakorn: own goals only, own self review only, no manager review, mid-year result visible'
select pg_temp.as_user('thanakorn@lotusridge.test');
set role authenticated;
select (select count(distinct employee_id) from goals) goal_owners,
       (select count(*) from reviews) reviews_visible,
       (select count(*) from reviews where kind='manager') manager_reviews_visible,
       (select count(*) from results) results_visible,
       (select count(*) from results r join cycles c on c.id=r.cycle_id where c.status <> 'published') unpublished_results;
\echo '--- Employee tries to edit another person''s goal (expect 0 rows updated)'
update goals set progress = 1 where employee_id <> (select employee_id from profiles where user_id = auth.uid());
\echo '--- Employee tries to create a cycle (expect permission error)'
select create_cycle('Hack', '2027-01-01', '2027-06-30', '2027-07-10');
reset role;

\echo '--- Manager krit: sees own team + transfer (Pimchanok as secondary reviewer)'
select pg_temp.as_user('krit@lotusridge.test');
set role authenticated;
select count(distinct employee_id) team_with_goals from goals;
select e.full_name from participants p join employees e on e.id=p.employee_id where p.secondary_reviewer_id = (select employee_id from profiles where user_id = auth.uid());
\echo '--- krit tries to edit a submitted review (expect 0 rows)'
update reviews set overall_comment = 'changed' where status = 'submitted';
reset role;

\echo '--- HR tries to close the cycle while reviews are missing (expect error)'
select pg_temp.as_user('nattaya@lotusridge.test');
set role authenticated;
select advance_cycle((select id from cycles where name='Annual Review 2026'), 'closed');
\echo '--- HR tries an illegal jump reviewing -> published (expect error)'
select advance_cycle((select id from cycles where name='Annual Review 2026'), 'published');
reset role;

\echo '--- HR creates a 2027 H1 cycle: messy cases are classified automatically (rolled back)'
begin;
select pg_temp.as_user('nattaya@lotusridge.test');
set local role authenticated;
select create_cycle('Probation Check 2027 H1', '2027-01-01', '2027-06-30', '2027-07-10') is not null as created;
select coalesce(reason_code::text, '(none)') reason, excluded, rankable, count(*)
from participants p join cycles c on c.id = p.cycle_id
where c.name = 'Probation Check 2027 H1' group by 1, 2, 3 order by 1;
rollback;

\echo '--- A score must point at exactly one of goal / competency (expect check violation)'
insert into review_scores (review_id, score) select id, 3 from reviews limit 1;
