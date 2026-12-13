import Link from "next/link";
import { ArrowRight, BookOpenCheck, CalendarClock, Layers, ListPlus, Shuffle, Target, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, DifficultyBadge, Empty, Page, Progress, cx } from "@/components/ui";

type Stat = { pattern_id: number; solved: number; target: number; aware: number; due: number; avg_confidence: number | null };
type Level = { level: string; score: number; easy: number; medium: number; hard: number; targets: number; patterns_covered: number };
type Item = { id: string; title: string; difficulty: string };

// Mirrors the thresholds in the user_level view (0001_init.sql).
const LEVELS = [
  { name: "Intermediate", score: 40, patterns: 6 },
  { name: "Advanced", score: 150, patterns: 12 },
  { name: "Expert", score: 400, patterns: 16 },
];

function greeting(timeZone: string) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(new Date()));
  return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const [{ data: today }, { data: prefs }] = await Promise.all([
    supabase.rpc("user_today"),
    supabase.from("user_prefs").select("timezone").maybeSingle(),
  ]);
  const hello = greeting(prefs?.timezone ?? "UTC");
  const [{ data: level }, { data: stats }, { data: patterns }, { data: dueList }, { data: targets }] = await Promise.all([
    supabase.from("user_level").select("*").maybeSingle<Level>(),
    supabase.from("pattern_stats").select("pattern_id, solved, target, aware, due, avg_confidence").returns<Stat[]>(),
    supabase.from("patterns").select("id, slug, name").order("sort_order"),
    supabase.from("problems").select("id, title, difficulty").lte("next_review", today).order("next_review").limit(5).returns<Item[]>(),
    supabase.from("problems").select("id, title, difficulty").eq("status", "target").order("created_at", { ascending: false }).limit(5).returns<Item[]>(),
  ]);
  const byPattern = new Map(stats?.map((s) => [s.pattern_id, s]));
  const due = stats?.reduce((n, s) => n + s.due, 0) ?? 0;

  const actions = (
    <>
      <Link href="/problems?add=1" className="btn-secondary"><ListPlus className="size-4" /> Add problem</Link>
      <Link href="/practice" className="btn"><Shuffle className="size-4" /> Start practice</Link>
    </>
  );

  if (!level) {
    return (
      <Page title={`${hello} 👋`} description="Your DSA journey starts here." actions={actions}>
        <Card>
          <Empty icon={<ListPlus className="size-5" />} title="Add your first problems">
            Record problems you&apos;ve solved, know about or want to cover. Your level, pattern coverage and revision plan build from them.
            <div className="mt-5"><Link href="/problems?add=1" className="btn">Add a problem <ArrowRight className="size-4" /></Link></div>
          </Empty>
        </Card>
      </Page>
    );
  }

  const solved = level.easy + level.medium + level.hard;
  const next = LEVELS.find((l) => level.score < l.score || level.patterns_covered < l.patterns);
  const total = patterns?.length ?? 0;

  return (
    <Page
      title={`${hello} 👋`}
      description={due ? `You have ${due} problem${due > 1 ? "s" : ""} due for revision today.` : "Nothing due for revision today. A good day to learn something new."}
      actions={actions}
    >
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="relative overflow-hidden p-5">
          <div aria-hidden className="absolute -top-10 -right-10 size-32 rounded-full bg-accent/20 blur-2xl" />
          <StatLabel icon={<Trophy className="size-4" />}>Level</StatLabel>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{level.level}</p>
          {next ? (
            <div className="mt-3 space-y-1.5">
              <Progress value={level.score} max={next.score} />
              <p className="text-xs text-muted">
                {next.name}: score {level.score}/{next.score} · patterns {level.patterns_covered}/{next.patterns}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">Top level reached. Score {level.score}.</p>
          )}
        </Card>

        <Card className="p-5">
          <StatLabel icon={<Target className="size-4" />}>Solved</StatLabel>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{solved}</p>
          <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-surface-3">
            {solved > 0 && (
              <>
                <div className="bg-easy" style={{ width: `${(level.easy / solved) * 100}%` }} />
                <div className="bg-medium" style={{ width: `${(level.medium / solved) * 100}%` }} />
                <div className="bg-hard" style={{ width: `${(level.hard / solved) * 100}%` }} />
              </>
            )}
          </div>
          <p className="mt-1.5 flex gap-3 text-xs text-muted">
            <span><b className="font-medium text-easy">{level.easy}</b> easy</span>
            <span><b className="font-medium text-medium">{level.medium}</b> medium</span>
            <span><b className="font-medium text-hard">{level.hard}</b> hard</span>
          </p>
        </Card>

        <Card className="p-5">
          <StatLabel icon={<Layers className="size-4" />}>Patterns covered</StatLabel>
          <p className="mt-2 text-2xl font-semibold tracking-tight">
            {level.patterns_covered}<span className="text-base font-normal text-subtle"> / {total}</span>
          </p>
          <Progress value={level.patterns_covered} max={total} className="mt-3" tone="bg-easy" />
          <p className="mt-1.5 text-xs text-muted">{level.targets} problems on your want-to-cover list</p>
        </Card>

        <Link href="/revise" className="card group p-5 transition hover:border-line-strong">
          <StatLabel icon={<CalendarClock className="size-4" />}>Due today</StatLabel>
          <p className={cx("mt-2 text-2xl font-semibold tracking-tight", due ? "text-medium" : "")}>{due}</p>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted group-hover:text-fg">
            Open revision plan <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
          </p>
        </Link>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Patterns" description="Your coverage per pattern, in recommended learning order." />
          <ul className="grid gap-px bg-line sm:grid-cols-2">
            {patterns?.map((p) => {
              const s = byPattern.get(p.id);
              const count = (s?.solved ?? 0) + (s?.aware ?? 0) + (s?.target ?? 0);
              return (
                <li key={p.id} className="bg-surface">
                  <Link href={`/problems?pattern=${p.slug}`} className="group block px-5 py-3.5 transition hover:bg-surface-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cx("truncate text-sm font-medium", count ? "" : "text-muted")}>{p.name}</span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                        {s?.due ? <span className="rounded bg-medium/10 px-1.5 py-0.5 text-medium">{s.due} due</span> : null}
                        <span className="tabular-nums">{s?.solved ?? 0}/{count}</span>
                      </span>
                    </div>
                    <Progress value={s?.solved ?? 0} max={count || 1} className="mt-2" tone="bg-easy" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          <MiniList title="Due for revision" icon={<BookOpenCheck className="size-4" />} items={dueList ?? []} empty="Nothing due. Nice work!" href="/revise" />
          <MiniList title="Want to cover" icon={<Target className="size-4" />} items={targets ?? []} empty="Your want-to-cover list is empty." href="/problems?status=target" />
        </div>
      </div>
    </Page>
  );
}

function StatLabel({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
      <span className="text-subtle">{icon}</span>
      {children}
    </p>
  );
}

function MiniList({ title, icon, items, empty, href }: { title: string; icon: React.ReactNode; items: Item[]; empty: string; href: string }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><span className="text-subtle">{icon}</span>{title}</h2>
        <Link href={href} className="text-xs text-muted hover:text-fg">View all</Link>
      </div>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={`/problems/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition hover:bg-surface-2">
                <span className="truncate">{p.title}</span>
                <DifficultyBadge value={p.difficulty} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-center text-sm text-muted">{empty}</p>
      )}
    </Card>
  );
}
