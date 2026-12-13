import Link from "next/link";
import { BookOpenCheck, CalendarDays, Clock, Lightbulb, ScrollText } from "lucide-react";
import { Card, DifficultyBadge, Empty, Page, cx } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { MINUTES, buildPlan, isDue, type PlanProblem } from "@/lib/revision-plan";
import { PrintButton } from "./print-button";

type Row = Omit<PlanProblem, "pattern" | "patternOrder"> & {
  key_idea: string | null;
  problem_patterns: { patterns: { name: string; sort_order: number } }[];
};

export default async function RevisePage({ searchParams }: PageProps<"/revise">) {
  const sp = await searchParams;
  const view = sp.view === "plan" ? "plan" : "sheet";
  const minutes = Math.min(600, Math.max(15, Number(sp.minutes) || 60));
  const scope = sp.scope === "due" ? "due" : "all";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("problems")
    .select("id, title, difficulty, confidence, next_review, key_idea, problem_patterns(patterns(name, sort_order))")
    .in("status", ["solved", "aware"])
    .returns<Row[]>();
  if (error) throw new Error(error.message);

  // Each problem sits under its earliest pattern in revision order.
  const problems = (data ?? []).map((r) => {
    const primary = r.problem_patterns.map((pp) => pp.patterns).sort((a, b) => a.sort_order - b.sort_order)[0];
    return { ...r, pattern: primary?.name ?? "Untagged", patternOrder: primary?.sort_order ?? 9999 };
  });
  // Your local date (timezone saved from the browser), the same "today" record_review uses.
  const { data: today, error: todayError } = await supabase.rpc("user_today");
  if (todayError) throw new Error(todayError.message);
  const due = problems.filter((p) => isDue(p, today)).length;

  return (
    <Page
      title="Revision"
      description={`${problems.length} problems to keep fresh · ${due} due today`}
      actions={<PrintButton />}
    >
      <nav className="mb-6 flex w-fit gap-1 rounded-lg bg-surface-2 p-1 print:hidden" aria-label="View">
        <Tab href="/revise" active={view === "sheet"}><ScrollText className="size-4" /> Revision sheet</Tab>
        <Tab href={`/revise?view=plan&minutes=${minutes}&scope=${scope}`} active={view === "plan"}><CalendarDays className="size-4" /> Day-by-day plan</Tab>
      </nav>

      {problems.length === 0 ? (
        <Card>
          <Empty icon={<BookOpenCheck className="size-5" />} title="Nothing to revise yet">
            Mark problems as solved or aware of, and they show up here grouped by pattern.
            <div className="mt-4"><Link href="/problems" className="btn">Go to problems</Link></div>
          </Empty>
        </Card>
      ) : view === "sheet" ? (
        <Sheet problems={problems} today={today} />
      ) : (
        <Plan problems={problems} today={today} minutes={minutes} scope={scope} />
      )}
    </Page>
  );
}

type P = PlanProblem & { key_idea: string | null };

function Sheet({ problems, today }: { problems: P[]; today: string }) {
  const groups = new Map<string, P[]>();
  for (const p of [...problems].sort((a, b) => a.patternOrder - b.patternOrder || a.title.localeCompare(b.title))) {
    const g = groups.get(p.pattern);
    if (g) g.push(p);
    else groups.set(p.pattern, [p]);
  }
  return (
    <div className="space-y-5">
      {[...groups].map(([pattern, items]) => (
        <Card key={pattern} className="break-inside-avoid overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-5 py-3">
            <h2 className="font-semibold">{pattern}</h2>
            <span className="text-xs text-muted">{items.length} problem{items.length > 1 ? "s" : ""}</span>
          </div>
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.id} className="grid gap-2 px-5 py-3 text-sm sm:grid-cols-[minmax(0,14rem)_5rem_1fr_6.5rem] sm:items-center">
                <Link href={`/problems/${p.id}`} className="truncate font-medium hover:text-accent-strong">{p.title}</Link>
                <span><DifficultyBadge value={p.difficulty} /></span>
                <span className="flex gap-2 text-fg/85">
                  {p.key_idea ? <><Lightbulb className="mt-0.5 size-3.5 shrink-0 text-medium" />{p.key_idea}</> : <span className="text-subtle">No key idea yet</span>}
                </span>
                <span className={cx("text-xs tabular-nums sm:text-right", isDue(p, today) ? "font-medium text-medium" : "text-muted")}>
                  {p.next_review ? (isDue(p, today) ? `Due ${p.next_review}` : p.next_review) : "Not reviewed"}
                  {p.confidence !== null && <span className="block text-subtle">recall {p.confidence}/5</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function Plan({ problems, today, minutes, scope }: { problems: P[]; today: string; minutes: number; scope: "all" | "due" }) {
  const days = buildPlan(problems, minutes, today, scope);
  const total = days.reduce((n, d) => n + d.minutes, 0);
  return (
    <div className="space-y-6">
      <Card className="p-5 print:hidden">
        <form className="flex flex-wrap items-end gap-4">
          <input type="hidden" name="view" value="plan" />
          <label>
            <span className="label">Minutes per day</span>
            <input name="minutes" type="number" min={15} max={600} step={5} defaultValue={minutes} className="input w-32" />
          </label>
          <label>
            <span className="label">Include</span>
            <select name="scope" defaultValue={scope} className="input w-auto">
              <option value="all">Everything I know</option>
              <option value="due">Only due now</option>
            </select>
          </label>
          <button className="btn">Build plan</button>
        </form>
        <p className="mt-4 text-xs text-muted">
          Estimates: easy {MINUTES.easy}, medium {MINUTES.medium}, hard {MINUTES.hard} minutes (recall the approach, skim your code). Due problems come first; each pattern starts with an easy anchor.
        </p>
      </Card>

      {days.length === 0 ? (
        <Card><Empty icon={<CalendarDays className="size-5" />} title="Nothing to revise for this selection" /></Card>
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm text-muted">
            <Clock className="size-4" /> {days.length} day{days.length > 1 ? "s" : ""} · {Math.round(total / 6) / 10} hours total
          </p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {days.map((d, i) => (
              <li key={d.date} className="card break-inside-avoid overflow-hidden">
                <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-4 py-3">
                  <p className="font-semibold">Day {i + 1}</p>
                  <p className="text-xs text-muted tabular-nums">{d.date} · {d.minutes} min</p>
                </div>
                <ul className="divide-y divide-line">
                  {d.items.map((p) => (
                    <li key={p.id} className="px-4 py-2.5">
                      <Link href={`/problems/${p.id}`} className="block truncate text-sm font-medium hover:text-accent-strong">{p.title}</Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <span className={cx("size-1.5 rounded-full", p.difficulty === "easy" ? "bg-easy" : p.difficulty === "medium" ? "bg-medium" : "bg-hard")} />
                        {p.pattern}{isDue(p, today) && <span className="text-medium">· due</span>}
                      </p>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx("flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition", active ? "bg-surface-3 text-fg shadow-sm" : "text-muted hover:text-fg")}
    >
      {children}
    </Link>
  );
}
