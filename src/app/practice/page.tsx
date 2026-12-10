import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { startPractice } from "./actions";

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
    <div className="space-y-8">
      <section className="max-w-2xl space-y-4">
        <h1 className="text-2xl font-semibold">Practice</h1>
        <p className="text-sm text-neutral-500">
          Random problems from your list, leaning towards the ones you&apos;re least confident on. Leave a filter empty to include everything.
        </p>
        <form action={startPractice} className="space-y-4">
          <fieldset className="text-sm">
            <legend className="mb-1 font-medium">How many?</legend>
            <div className="flex gap-4">
              {[1, 2, 3, 4].map((n) => (
                <label key={n} className="flex items-center gap-1">
                  <input type="radio" name="count" value={n} defaultChecked={n === 3} /> {n}
                </label>
              ))}
            </div>
          </fieldset>
          <Checks legend="Status" name="status" options={[["solved", "Solved"], ["aware", "Aware of"], ["target", "Want to cover"]]} />
          <Checks legend="Difficulty" name="difficulty" options={[["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]]} />
          <Checks legend="Patterns" name="patterns" options={(patterns ?? []).map((p) => [p.slug, p.name])} />
          <button className="btn">Start practice</button>
          {typeof error === "string" && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Recent sessions</h2>
        {sessions?.length ? (
          <ul className="divide-y divide-neutral-500/20 text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex gap-3 py-1.5">
                <Link href={`/practice/${s.id}`} className="hover:underline">{new Date(s.created_at).toLocaleString()}</Link>
                <span>{s.practice_items.filter((i) => i.solved).length}/{s.practice_items.length} solved</span>
                <span className="text-neutral-500">{s.finished_at ? "finished" : "in progress"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No sessions yet.</p>
        )}
      </section>
    </div>
  );
}

function Checks({ legend, name, options }: { legend: string; name: string; options: string[][] }) {
  return (
    <fieldset className="text-sm">
      <legend className="mb-1 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map(([value, label]) => (
          <label key={value} className="flex items-center gap-1">
            <input type="checkbox" name={name} value={value} /> {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
