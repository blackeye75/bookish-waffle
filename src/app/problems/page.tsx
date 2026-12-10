import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addProblem } from "./actions";
import { ProblemForm } from "./problem-form";
import { StatusSelect } from "./status-select";

type Row = {
  id: string;
  title: string;
  difficulty: string;
  status: string;
  source_url: string | null;
  problem_patterns: { patterns: { slug: string; name: string } }[];
};

const FILTERS = [
  ["", "All"],
  ["solved", "Solved"],
  ["aware", "Aware of"],
  ["target", "Want to cover"],
] as const;

export default async function ProblemsPage({ searchParams }: PageProps<"/problems">) {
  const { status, pattern } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("problems")
    .select("id, title, difficulty, status, source_url, problem_patterns(patterns(slug, name))")
    .order("created_at", { ascending: false });
  if (typeof status === "string" && status) query = query.eq("status", status);

  const [{ data: problems, error }, { data: patterns }] = await Promise.all([
    query.returns<Row[]>(),
    supabase.from("patterns").select("id, slug, name").order("sort_order"),
  ]);
  if (error) throw new Error(error.message);

  // shortcut: pattern filter runs in JS; fine for a personal list, move to SQL past a few thousand rows.
  const rows = (problems ?? []).filter(
    (p) => !pattern || p.problem_patterns.some((pp) => pp.patterns.slug === pattern),
  );
  const href = (s?: string, pt?: string) => {
    const q = new URLSearchParams();
    if (s) q.set("status", s);
    if (pt) q.set("pattern", pt);
    return `/problems${q.size ? `?${q}` : ""}`;
  };
  const pat = typeof pattern === "string" ? pattern : undefined;
  const st = typeof status === "string" ? status : undefined;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-2xl font-semibold">Add a problem</h1>
        <ProblemForm action={addProblem} patterns={patterns ?? []} submitLabel="Add" />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {FILTERS.map(([value, label]) => (
            <Link
              key={value}
              href={href(value, pat)}
              className={`rounded px-2 py-1 ${(st ?? "") === value ? "bg-foreground text-background" : "border border-neutral-500/40"}`}
            >
              {label}
            </Link>
          ))}
          <span className="ml-2 text-neutral-500">Pattern:</span>
          {pat ? (
            <Link href={href(st)} className="rounded border border-neutral-500/40 px-2 py-1">
              {patterns?.find((p) => p.slug === pat)?.name ?? pat} ✕
            </Link>
          ) : (
            <span className="text-neutral-500">click a tag below</span>
          )}
        </div>

        <p className="text-sm text-neutral-500">{rows.length} problems</p>
        <ul className="divide-y divide-neutral-500/20">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
              <Link href={`/problems/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
              <span className={`text-xs ${p.difficulty === "easy" ? "text-green-600" : p.difficulty === "medium" ? "text-amber-600" : "text-red-600"}`}>
                {p.difficulty}
              </span>
              {p.problem_patterns.map((pp) => (
                <Link key={pp.patterns.slug} href={href(st, pp.patterns.slug)} className="rounded bg-neutral-500/15 px-1.5 text-xs">
                  {pp.patterns.name}
                </Link>
              ))}
              <span className="ml-auto flex items-center gap-3">
                {p.source_url && (
                  <a href={p.source_url} target="_blank" rel="noreferrer" className="text-xs text-neutral-500 hover:underline">
                    link
                  </a>
                )}
                <StatusSelect id={p.id} status={p.status} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
