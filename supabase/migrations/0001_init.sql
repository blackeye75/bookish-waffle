-- DSA tracker schema. Every user-owned row carries user_id; RLS limits rows to auth.uid().

create type difficulty as enum ('easy', 'medium', 'hard');
create type problem_status as enum ('aware', 'solved', 'target');

create table patterns (
  id serial primary key,
  slug text unique not null,
  name text not null,
  sort_order int not null -- revision order: prerequisites first
);

insert into patterns (slug, name, sort_order) values
  ('arrays-hashing', 'Arrays & Hashing', 10),
  ('two-pointers', 'Two Pointers', 20),
  ('sliding-window', 'Sliding Window', 30),
  ('prefix-sum', 'Prefix Sum', 40),
  ('kadane', 'Kadane', 50),
  ('binary-search', 'Binary Search', 60),
  ('stack', 'Stack / Monotonic Stack', 70),
  ('linked-list', 'Linked List', 80),
  ('recursion-backtracking', 'Recursion & Backtracking', 90),
  ('trees', 'Trees', 100),
  ('heap', 'Heap / Priority Queue', 110),
  ('intervals', 'Intervals', 120),
  ('greedy', 'Greedy', 130),
  ('graphs', 'Graphs (BFS/DFS)', 140),
  ('union-find', 'Union Find', 150),
  ('trie', 'Trie', 160),
  ('dp-1d', 'DP 1D', 170),
  ('dp-2d', 'DP 2D', 180),
  ('bit-manipulation', 'Bit Manipulation', 190);

create table problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  source_url text,              -- link only; solving happens in-app
  difficulty difficulty not null,
  status problem_status not null default 'target',
  statement text,               -- your notes or an AI-written original statement, never scraped text
  key_idea text,                -- one-line trick shown on the revision sheet
  starter_code jsonb not null default '{}', -- {"python": "...", "cpp": "..."}
  confidence smallint check (confidence between 0 and 5),
  ease real not null default 2.5,             -- SM-2
  interval_days int not null default 0,
  reps int not null default 0,
  next_review date,
  last_reviewed timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, title)
);

create table problem_patterns (
  problem_id uuid not null references problems on delete cascade,
  pattern_id int not null references patterns,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (problem_id, pattern_id)
);

create table test_cases (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  input text not null,
  expected text not null,
  is_hidden boolean not null default false
);

create table submissions (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  language text not null,
  code text not null,
  verdict text not null check (verdict in ('accepted','wrong_answer','runtime_error','time_limit','compile_error')),
  passed int not null,
  total int not null,
  created_at timestamptz not null default now()
);

create table workspaces (
  problem_id uuid not null references problems on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code jsonb not null default '{}',   -- drafts per language
  canvas jsonb,                       -- tldraw snapshot
  updated_at timestamptz not null default now(),
  primary key (user_id, problem_id)
);

create table practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table practice_items (
  session_id uuid not null references practice_sessions on delete cascade,
  problem_id uuid not null references problems on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  position smallint not null,
  solved boolean not null default false,
  primary key (session_id, problem_id)
);

create table ai_messages (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  mode text not null default 'chat' check (mode in ('chat','hint','dry_run','analogy','review')),
  content text not null,
  created_at timestamptz not null default now()
);

create index on problems (user_id, next_review);
create index on submissions (problem_id, created_at desc);
create index on ai_messages (problem_id, created_at);

-- RLS
alter table patterns enable row level security;
create policy patterns_read on patterns for select to authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['problems','problem_patterns','test_cases','submissions',
                           'workspaces','practice_sessions','practice_items','ai_messages']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_rows on %I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Level (feature 5)
create view user_level with (security_invoker = true) as
with s as (
  select p.user_id,
    count(*) filter (where p.status = 'solved' and p.difficulty = 'easy')   as easy,
    count(*) filter (where p.status = 'solved' and p.difficulty = 'medium') as medium,
    count(*) filter (where p.status = 'solved' and p.difficulty = 'hard')   as hard,
    count(*) filter (where p.status = 'target') as targets,
    (select count(distinct pp.pattern_id) from problem_patterns pp
       join problems q on q.id = pp.problem_id
      where q.user_id = p.user_id and q.status = 'solved') as patterns_covered
  from problems p group by p.user_id
)
select *, easy + 3 * medium + 6 * hard as score,
  case
    when easy + 3 * medium + 6 * hard >= 400 and patterns_covered >= 16 then 'Expert'
    when easy + 3 * medium + 6 * hard >= 150 and patterns_covered >= 12 then 'Advanced'
    when easy + 3 * medium + 6 * hard >= 40  and patterns_covered >= 6  then 'Intermediate'
    else 'Beginner'
  end as level
from s;

create view pattern_stats with (security_invoker = true) as
select p.user_id, pt.id as pattern_id, pt.slug, pt.name, pt.sort_order,
  count(*) filter (where p.status = 'solved') as solved,
  count(*) filter (where p.status = 'target') as target,
  count(*) filter (where p.status = 'aware')  as aware,
  count(*) filter (where p.next_review <= current_date) as due,
  round(avg(p.confidence), 2) as avg_confidence
from problems p
join problem_patterns pp on pp.problem_id = p.id
join patterns pt on pt.id = pp.pattern_id
group by p.user_id, pt.id;

-- Practice picker (feature 3): random, leaning to low-confidence problems.
create function pick_practice(n int, pattern_slugs text[] default null, diffs difficulty[] default null)
returns setof problems language sql volatile security invoker as $$
  select p.* from problems p
  where p.user_id = auth.uid()
    and (diffs is null or p.difficulty = any (diffs))
    and (pattern_slugs is null or exists (
      select 1 from problem_patterns pp join patterns pt on pt.id = pp.pattern_id
      where pp.problem_id = p.id and pt.slug = any (pattern_slugs)))
  order by coalesce(p.confidence, 0) + random() * 3
  limit least(greatest(n, 1), 10);
$$;

-- SM-2 review (feature 7). quality: 0 = forgot, 5 = perfect recall.
create function record_review(pid uuid, quality int)
returns problems language plpgsql security invoker as $$
declare r problems;
begin
  if quality not between 0 and 5 then raise exception 'quality must be 0..5'; end if;
  update problems p set
    reps = case when quality < 3 then 0 else p.reps + 1 end,
    interval_days = case
      when quality < 3 then 1
      when p.reps = 0 then 1
      when p.reps = 1 then 6
      else round(p.interval_days * p.ease)::int end,
    ease = greatest(1.3, p.ease + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
    confidence = quality,
    last_reviewed = now()
  where p.id = pid and p.user_id = auth.uid()
  returning * into r;
  if r.id is null then raise exception 'problem not found'; end if;
  update problems set next_review = current_date + r.interval_days where id = pid returning * into r;
  return r;
end $$;
