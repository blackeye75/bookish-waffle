import Link from "next/link";
import { ChevronRight, History, Shuffle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, CardHeader, Empty, Page, Progress, cx } from "@/components/ui";
import { startPractice } from "./actions";
import { StartButton } from "./start-button";

type Session = { id: string; created_at: string; finished_at: string | null; practice_items: { solved: boolean }[] };

export default async function PracticePage({ searchParams }: PageProps<"/practice">) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const [{ data: patterns }, { data: sessions }] = await Promise.all([
    supabase.from("patterns").select("slug, name").order("sort_order"),
    supabase
      .from("practice_sessions")
      .select("id, created_at, finished_at, practice_items(solved)")
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<Session[]>(),
  ]);

  return (
    <Page title="Practice" description="Random problems from your list, leaning towards the ones you're least confident on. Solve them here, timed, without leaving the app.">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="New session" description="Leave a filter empty to include everything." />
          <form action={startPractice} className="space-y-6 p-5">
            <fieldset>
              <legend className="label">How many problems?</legend>
              <div className="grid max-w-xs grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <label key={n} className="chip justify-center rounded-xl py-3 text-base font-semibold">
                    <input type="radio" name="count" value={n} defaultChecked={n === 3} className="sr-only" /> {n}
                  </label>
                ))}
              </div>
            </fieldset>
            <Chips legend="Status" name="status" options={[["solved", "Solved"], ["aware", "Aware of"], ["target", "Want to cover"]]} />
            <Chips legend="Difficulty" name="difficulty" options={[["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]]} />
            <Chips legend="Patterns" name="patterns" options={(patterns ?? []).map((p) => [p.slug, p.name])} />
            {typeof error === "string" && <Alert>{error}</Alert>}
            <div className="border-t border-line pt-5"><StartButton /></div>
          </form>
        </Card>

        <Card className="h-fit">
          <CardHeader title={<span className="flex items-center gap-2"><History className="size-4 text-subtle" /> Recent sessions</span>} />
          {sessions?.length ? (
            <ul className="divide-y divide-line">
              {sessions.map((s) => {
                const solved = s.practice_items.filter((i) => i.solved).length;
                const total = s.practice_items.length;
                return (
                  <li key={s.id}>
                    <Link href={`/practice/${s.id}`} className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-surface-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="font-medium">{new Date(s.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                          <span className={cx("rounded px-1.5 py-0.5 text-[11px]", s.finished_at ? "bg-surface-3 text-muted" : "bg-accent/15 text-accent-strong")}>
                            {s.finished_at ? "Finished" : "In progress"}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <Progress value={solved} max={total} className="flex-1" tone="bg-ok" />
                          <span className="text-xs text-muted tabular-nums">{solved}/{total}</span>
                        </div>
                      </div>
                      <ChevronRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty icon={<Shuffle className="size-5" />} title="No sessions yet">Start one to warm up.</Empty>
          )}
        </Card>
      </div>
    </Page>
  );
}

function Chips({ legend, name, options }: { legend: string; name: string; options: string[][] }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, label]) => (
          <label key={value} className="chip">
            <input type="checkbox" name={name} value={value} className="sr-only" /> {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
