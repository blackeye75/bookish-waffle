-- Keep test cases in the order they were added.
alter table test_cases add column created_at timestamptz not null default now();
create index on test_cases (problem_id, created_at);
