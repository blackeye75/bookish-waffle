\set ON_ERROR_STOP 1
grant usage on schema public to authenticated;
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
insert into problems (title, difficulty, status) values ('Two Sum','easy','solved'),('Max Subarray','medium','solved'),('Min Window','hard','target');
insert into problem_patterns (problem_id, pattern_id) select p.id, pt.id from problems p, patterns pt where (p.title,pt.slug) in (('Two Sum','arrays-hashing'),('Max Subarray','kadane'),('Min Window','sliding-window'));
select easy, medium, hard, patterns_covered, score, level from user_level;
select slug, solved, target from pattern_stats order by sort_order;
select count(*) as picked from pick_practice(2);
select title from pick_practice(4, array['kadane']);
-- SM-2: 5,5,5 -> intervals 1,6,16 ; then fail -> 1
select interval_days, reps, ease from record_review((select id from problems where title='Two Sum'), 5);
select interval_days, reps, ease from record_review((select id from problems where title='Two Sum'), 5);
select interval_days, reps, ease, next_review = current_date + 16 as due_ok from record_review((select id from problems where title='Two Sum'), 5);
select interval_days, reps from record_review((select id from problems where title='Two Sum'), 1);
-- RLS: user b sees nothing and cannot review a's problem
set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as b_sees from problems;
do $$ begin perform record_review((select id from problems limit 1), 5); exception when others then raise notice 'b blocked: %', sqlerrm; end $$;
-- 0002: users manage their own AI settings but can't give themselves a plan
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
insert into ai_settings (model, api_key_enc, api_key_last4) values ('claude-sonnet-5-5', 'ciphertext', 'abcd');
do $$ begin insert into subscriptions (user_id, plan) values (auth.uid(), 'pro'); raise exception 'self-upgrade allowed!';
exception when insufficient_privilege then raise notice 'self-upgrade blocked'; end $$;
set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as b_sees_a_settings from ai_settings;
-- 0003 / M2: tests in insertion order, submissions, draft upsert
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
insert into test_cases (problem_id, input, expected) select id, '1', 'first' from problems where title = 'Two Sum';
insert into test_cases (problem_id, input, expected, is_hidden) select id, '2', 'second', true from problems where title = 'Two Sum';
select string_agg(expected, ',' order by created_at) as test_order from test_cases;
insert into submissions (problem_id, language, code, verdict, passed, total) select id, 'python', 'print(1)', 'accepted', 2, 2 from problems where title = 'Two Sum';
insert into workspaces (user_id, problem_id, code) select auth.uid(), id, '{"python":"v1"}' from problems where title = 'Two Sum';
insert into workspaces (user_id, problem_id, code) select auth.uid(), id, '{"python":"v2"}' from problems where title = 'Two Sum'
  on conflict (user_id, problem_id) do update set code = excluded.code;
select code->>'python' as draft from workspaces;
set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select (select count(*) from test_cases) + (select count(*) from submissions) + (select count(*) from workspaces) as b_sees_m2_rows;
-- 0004 / M3: practice sessions
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as picked_solved_only from pick_practice(10, null, null, array['solved']::problem_status[]);
select start_practice(2) as s1 \gset
select count(*) as items_in_s1 from practice_items where session_id = :'s1';
do $$ begin perform start_practice(3, array['trie']); raise exception 'empty pick should fail';
exception when sqlstate 'P0002' then raise notice 'empty pick rejected'; end $$;
select count(*) as sessions_total from practice_sessions; -- still 1: the failed start left nothing behind
-- finish s1, open s2 with the kadane problem; an accept ticks only the open session
update practice_sessions set finished_at = now() where id = :'s1';
select start_practice(1, array['kadane']) as s2 \gset
select mark_practice_solved((select id from problems where title = 'Max Subarray'));
select (session_id = :'s2') as in_open_session, solved from practice_items i
  join problems p on p.id = i.problem_id where p.title = 'Max Subarray' order by 1;
-- 0005: timezone-aware "today" and daily usage caps
set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select user_today() = current_date as utc_default;
insert into user_prefs (timezone) values ('Pacific/Kiritimati'); -- UTC+14: always ahead of UTC
select user_today() = (now() at time zone 'Pacific/Kiritimati')::date as local_today;
select next_review = (now() at time zone 'Pacific/Kiritimati')::date + 1 as review_uses_local_day
  from record_review((select id from problems where title = 'Max Subarray'), 4);
do $$ begin update user_prefs set timezone = 'Mars/Olympus'; raise exception 'bad timezone accepted!';
exception when raise_exception then
  if sqlerrm like 'unknown timezone%' then raise notice 'bad timezone rejected'; else raise; end if; end $$;
select consume_quota('judge', 3, 5) as first_ok, consume_quota('judge', 3, 5) as over_cap, consume_quota('judge', 2, 5) as fills_cap;
select kind, used from usage_daily;
update usage_daily set used = 0; -- RLS: no update policy, so this changes nothing
delete from usage_daily;
select used as still_5 from usage_daily where kind = 'judge';
select consume_quota('bogus', 1, 5) as bad_kind;
set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as b_sees_a_usage from usage_daily;
select consume_quota('judge', 5, 5) as b_has_own_quota;
