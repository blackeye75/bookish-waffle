-- Daily usage caps on app-paid calls, and "today" in the user's own timezone.

-- Timezone ---------------------------------------------------------------
create table user_prefs (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  timezone text not null default 'UTC',
  updated_at timestamptz not null default now()
);
alter table user_prefs enable row level security;
create policy own_rows on user_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Checked once on write so user_today() can stay a cheap lookup.
create function check_timezone() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'unknown timezone %', new.timezone;
  end if;
  return new;
end $$;
create trigger user_prefs_timezone before insert or update on user_prefs
  for each row execute function check_timezone();

create function user_today() returns date language sql stable security invoker as $$
  select (now() at time zone coalesce((select timezone from user_prefs where user_id = auth.uid()), 'UTC'))::date;
$$;

create or replace view pattern_stats with (security_invoker = true) as
select p.user_id, pt.id as pattern_id, pt.slug, pt.name, pt.sort_order,
  count(*) filter (where p.status = 'solved') as solved,
  count(*) filter (where p.status = 'target') as target,
  count(*) filter (where p.status = 'aware')  as aware,
  count(*) filter (where p.next_review <= user_today()) as due,
  round(avg(p.confidence), 2) as avg_confidence
from problems p
join problem_patterns pp on pp.problem_id = p.id
join patterns pt on pt.id = pp.pattern_id
group by p.user_id, pt.id;

create or replace function record_review(pid uuid, quality int)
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
  update problems set next_review = user_today() + r.interval_days where id = pid returning * into r;
  return r;
end $$;

-- Usage caps -------------------------------------------------------------
-- Counted per UTC day, so changing your timezone can't reset a cap.
create table usage_daily (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  kind text not null check (kind in ('ai', 'judge')),
  used int not null default 0,
  primary key (user_id, day, kind)
);
alter table usage_daily enable row level security;
-- Read-only for users: only consume_quota (security definer) writes, so nobody can reset their own count.
create policy own_rows_read on usage_daily for select using (user_id = auth.uid());

-- Adds `amount` to today's count if that stays within `lim`; returns whether it did.
-- Calling it directly only spends your own quota, so a client-chosen `lim` grants nothing.
create function consume_quota(kind text, amount int, lim int)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or amount < 1 or kind not in ('ai', 'judge') then return false; end if;
  insert into usage_daily (user_id, day, kind) values (auth.uid(), current_date, kind) on conflict do nothing;
  update usage_daily u set used = u.used + amount
  where u.user_id = auth.uid() and u.day = current_date and u.kind = consume_quota.kind and u.used + amount <= lim;
  return found;
end $$;
revoke execute on function consume_quota(text, int, int) from public, anon;
grant execute on function consume_quota(text, int, int) to authenticated;
