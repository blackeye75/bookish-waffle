import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type Stat = { pattern_id: number; solved: number; target: number; aware: number; due: number; avg_confidence: number | null };

export default async function DashboardPage() {
  const supabase = await createClient();
  const [{ data: level }, { data: stats }, { data: patterns }] = await Promise.all([
    supabase.from("user_level").select("*").maybeSingle(),
    supabase.from("pattern_stats").select("pattern_id, solved, target, aware, due, avg_confidence"),
    supabase.from("patterns").select("id, slug, name").order("sort_order"),
  ]);
  const byPattern = new Map((stats as Stat[] | null)?.map((s) => [s.pattern_id, s]));
  const due = (stats as Stat[] | null)?.reduce((n, s) => n + s.due, 0) ?? 0;

  if (!level) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Welcome</h1>
        <p>Add the problems you know, have solved or want to cover, and your level shows up here.</p>
        <Link href="/problems" className="btn inline-block">Add problems</Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-4">
        <Card label="Level" value={level.level} />
        <Card label="Score" value={level.score} hint="easy×1 + medium×3 + hard×6" />
        <Card label="Solved" value={`${level.easy} / ${level.medium} / ${level.hard}`} hint="easy / medium / hard" />
        <Card label="Patterns covered" value={`${level.patterns_covered} / ${patterns?.length ?? 0}`} hint={`${level.targets} targets · ${due} due for revision`} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Patterns</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-neutral-500">
            <tr>
              <th className="py-1 font-normal">Pattern</th>
              <th className="font-normal">Solved</th>
              <th className="font-normal">Aware</th>
              <th className="font-normal">Want to cover</th>
              <th className="font-normal">Avg confidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-500/20">
            {patterns?.map((p) => {
              const s = byPattern.get(p.id);
              return (
                <tr key={p.id} className={s?.solved ? "" : "text-neutral-500"}>
                  <td className="py-1.5">
                    <Link href={`/problems?pattern=${p.slug}`} className="hover:underline">{p.name}</Link>
                  </td>
                  <td>{s?.solved ?? 0}</td>
                  <td>{s?.aware ?? 0}</td>
                  <td>{s?.target ?? 0}</td>
                  <td>{s?.avg_confidence ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Card({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded border border-neutral-500/30 p-4">
      <p className="text-sm text-neutral-500">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
      {hint && <p className="text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
