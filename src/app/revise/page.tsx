import Link from "next/link";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <h1 className="mr-4 text-2xl font-semibold">Revision</h1>
        <Tab href="/revise" active={view === "sheet"}>Sheet</Tab>
        <Tab href={`/revise?view=plan&minutes=${minutes}&scope=${scope}`} active={view === "plan"}>Plan</Tab>
        <span className="text-sm text-neutral-500">{problems.length} problems · {due} due today</span>
        <span className="ml-auto"><PrintButton /></span>
      </div>

      {problems.length === 0 ? (
        <p>Mark problems as solved or aware first. <Link href="/problems" className="underline">Go to problems</Link></p>
      ) : view === "sheet" ? (
        <Sheet problems={problems} today={today} />
      ) : (
        <Plan problems={problems} today={today} minutes={minutes} scope={scope} />
      )}
    </div>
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
    <div className="space-y-6">
      {[...groups].map(([pattern, items]) => (
        <section key={pattern} className="break-inside-avoid">
          <h2 className="mb-1 font-semibold">{pattern} <span className="text-sm font-normal text-neutral-500">({items.length})</span></h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-500/20">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="w-1/4 py-1 pr-2">
                    <Link href={`/problems/${p.id}`} className="hover:underline">{p.title}</Link>
                  </td>
                  <td className="w-16 text-xs">{p.difficulty}</td>
                  <td className="pr-2">{p.key_idea ?? <span className="text-neutral-500">add a key idea</span>}</td>
                  <td className="w-20 text-xs">{p.confidence === null ? "—" : `${p.confidence}/5`}</td>
                  <td className={`w-24 text-xs ${isDue(p, today) ? "font-semibold text-red-600" : "text-neutral-500"}`}>
                    {p.next_review ? (isDue(p, today) ? `due ${p.next_review}` : p.next_review) : "not reviewed"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

function Plan({ problems, today, minutes, scope }: { problems: P[]; today: string; minutes: number; scope: "all" | "due" }) {
  const days = buildPlan(problems, minutes, today, scope);
  const total = days.reduce((n, d) => n + d.minutes, 0);
  return (
    <div className="space-y-5">
      <form className="flex flex-wrap items-end gap-3 text-sm print:hidden">
        <input type="hidden" name="view" value="plan" />
        <label>
          Minutes per day
          <input name="minutes" type="number" min={15} max={600} step={5} defaultValue={minutes} className="input mt-1 w-28" />
        </label>
        <label>
          Include
          <select name="scope" defaultValue={scope} className="input mt-1 w-auto">
            <option value="all">Everything I know</option>
            <option value="due">Only due now</option>
          </select>
        </label>
        <button className="btn">Build plan</button>
      </form>
      <p className="text-sm">
        {days.length === 0
          ? "Nothing to revise for this selection."
          : `${days.length} day${days.length > 1 ? "s" : ""} · ${Math.round(total / 6) / 10} hours total. Estimates: easy ${MINUTES.easy}, medium ${MINUTES.medium}, hard ${MINUTES.hard} minutes (recall the approach, skim your code). Due problems come first; each pattern starts with an easy anchor.`}
      </p>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {days.map((d, i) => (
          <li key={d.date} className="break-inside-avoid rounded border border-neutral-500/30 p-3">
            <p className="mb-1 font-semibold">Day {i + 1} · {d.date} <span className="font-normal text-neutral-500">· {d.minutes} min</span></p>
            <ul className="space-y-0.5 text-sm">
              {d.items.map((p) => (
                <li key={p.id}>
                  <Link href={`/problems/${p.id}`} className="hover:underline">{p.title}</Link>{" "}
                  <span className="text-xs text-neutral-500">{p.pattern} · {p.difficulty}{isDue(p, today) && " · due"}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`rounded px-2 py-1 text-sm ${active ? "bg-foreground text-background" : "border border-neutral-500/40"}`}>
      {children}
    </Link>
  );
}
