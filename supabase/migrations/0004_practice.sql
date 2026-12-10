-- Practice sessions (feature 3): pick by pattern, difficulty and status; create the session atomically.

drop function pick_practice(int, text[], difficulty[]);

create function pick_practice(
  n int,
  pattern_slugs text[] default null,
  diffs difficulty[] default null,
  statuses problem_status[] default null
) returns setof problems language sql volatile security invoker as $$
  select p.* from problems p
  where p.user_id = auth.uid()
    and (diffs is null or p.difficulty = any (diffs))
    and (statuses is null or p.status = any (statuses))
    and (pattern_slugs is null or exists (
      select 1 from problem_patterns pp join patterns pt on pt.id = pp.pattern_id
      where pp.problem_id = p.id and pt.slug = any (pattern_slugs)))
  order by coalesce(p.confidence, 0) + random() * 3 -- lean towards weak problems, still random
  limit least(greatest(n, 1), 10);
$$;

create function start_practice(
  n int,
  pattern_slugs text[] default null,
  diffs difficulty[] default null,
  statuses problem_status[] default null
) returns uuid language plpgsql security invoker as $$
declare sid uuid;
begin
  insert into practice_sessions default values returning id into sid;
  insert into practice_items (session_id, problem_id, position)
    select sid, p.id, (row_number() over ())::smallint
    from pick_practice(n, pattern_slugs, diffs, statuses) p;
  if not found then
    raise exception 'No problems match these filters' using errcode = 'P0002';
  end if;
  return sid;
end $$;

-- Called after an accepted submission: tick the problem off in every unfinished session.
create function mark_practice_solved(pid uuid) returns void language sql security invoker as $$
  update practice_items i set solved = true
  from practice_sessions s
  where s.id = i.session_id and s.finished_at is null and i.problem_id = pid and not i.solved;
$$;
