import Link from "next/link";
import { ExternalLink, ListPlus, Plus, Search, SearchX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, DifficultyBadge, Empty, Page, Tag, cx } from "@/components/ui";
import { addProblem } from "./actions";
import { ProblemForm } from "./problem-form";
import { StatusSelect } from "./status-select";
import { AutoSubmitSelect } from "./auto-submit-select";

type Row = {
  id: string;
  title: string;
  difficulty: string;
  status: string;
  source_url: string | null;
  confidence: number | null;
  next_review: string | null;
  problem_patterns: { patterns: { slug: string; name: string } }[];
};

const FILTERS = [
  ["", "All"],
  ["solved", "Solved"],
  ["aware", "Aware of"],
  ["target", "Want to cover"],
] as const;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function ProblemsPage({ searchParams }: PageProps<"/problems">) {
  const sp = await searchParams;
  const status = one(sp.status);
  const pattern = one(sp.pattern);
  const q = one(sp.q).trim().toLowerCase();
  const supabase = await createClient();

  const [{ data: problems, error }, { data: patterns }] = await Promise.all([
    supabase
      .from("problems")
      .select("id, title, difficulty, status, source_url, confidence, next_review, problem_patterns(patterns(slug, name))")
      .order("created_at", { ascending: false })
      .returns<Row[]>(),
    supabase.from("patterns").select("id, slug, name").order("sort_order"),
  ]);
  if (error) throw new Error(error.message);

  // shortcut: filtering runs in JS so the tabs can show counts; fine for a personal list, move to SQL past a few thousand rows.
  const base = (problems ?? []).filter(
    (p) => (!pattern || p.problem_patterns.some((pp) => pp.patterns.slug === pattern)) && (!q || p.title.toLowerCase().includes(q)),
  );
  const rows = status ? base.filter((p) => p.status === status) : base;
  const count = (s: string) => (s ? base.filter((p) => p.status === s).length : base.length);
  const href = (s: string) => {
    const u = new URLSearchParams();
    if (s) u.set("status", s);
    if (pattern) u.set("pattern", pattern);
    if (q) u.set("q", q);
    return `/problems${u.size ? `?${u}` : ""}`;
  };

  return (
    <Page
      title="Problems"
      description={`${problems?.length ?? 0} problems in your list`}
      actions={
        <a href="#add" className="btn"><Plus className="size-4" /> Add problem</a>
      }
    >
      <details id="add" open={sp.add === "1" || !problems?.length} className="card group mb-6 open:animate-in">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-semibold select-none [&::-webkit-details-marker]:hidden">
          <ListPlus className="size-4 text-accent" /> Add a problem
          <span className="ml-auto text-xs font-normal text-muted group-open:hidden">Click to expand</span>
        </summary>
        <div className="border-t border-line px-5 py-5">
          <ProblemForm action={addProblem} patterns={patterns ?? []} submitLabel="Add problem" />
        </div>
      </details>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <nav className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-surface-2 p-1" aria-label="Status">
            {FILTERS.map(([value, label]) => (
              <Link
                key={value}
                href={href(value)}
                aria-current={status === value ? "page" : undefined}
                className={cx(
                  "rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition",
                  status === value ? "bg-surface-3 text-fg shadow-sm" : "text-muted hover:text-fg",
                )}
              >
                {label} <span className="ml-1 text-xs text-subtle tabular-nums">{count(value)}</span>
              </Link>
            ))}
          </nav>
          <form className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
            {status && <input type="hidden" name="status" value={status} />}
            <AutoSubmitSelect name="pattern" defaultValue={pattern} aria-label="Pattern">
              <option value="">All patterns</option>
              {patterns?.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </AutoSubmitSelect>
            <label className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle" />
              <input name="q" defaultValue={q} placeholder="Search problems" aria-label="Search problems" className="input w-full py-1.5 pl-8 sm:w-56" />
            </label>
          </form>
        </div>

        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs tracking-wide text-subtle uppercase">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Problem</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Difficulty</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Recall</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Next review</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((p) => (
                  <tr key={p.id} className="group transition hover:bg-surface-2">
                    <td className="px-4 py-3 sm:px-5">
                      <div className="flex items-center gap-2">
                        <Link href={`/problems/${p.id}`} className="font-medium hover:text-accent-strong">{p.title}</Link>
                        {p.source_url && (
                          <a href={p.source_url} target="_blank" rel="noreferrer" aria-label="Original problem" className="text-subtle opacity-0 transition group-hover:opacity-100 hover:text-fg">
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                      {p.problem_patterns.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <span className="sm:hidden"><DifficultyBadge value={p.difficulty} /></span>
                          {p.problem_patterns.map((pp) => <Tag key={pp.patterns.slug}>{pp.patterns.name}</Tag>)}
                        </div>
                      )}
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell"><DifficultyBadge value={p.difficulty} /></td>
                    <td className="hidden px-3 py-3 md:table-cell"><Dots value={p.confidence} /></td>
                    <td className="hidden px-3 py-3 text-xs text-muted tabular-nums md:table-cell">{p.next_review ?? "—"}</td>
                    <td className="px-4 py-3 text-right sm:px-5"><StatusSelect id={p.id} status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={<SearchX className="size-5" />} title={problems?.length ? "No problems match these filters" : "No problems yet"}>
            {problems?.length ? <Link href="/problems" className="text-accent hover:underline">Clear filters</Link> : "Add your first problem above."}
          </Empty>
        )}
      </Card>
    </Page>
  );
}

function Dots({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-subtle">—</span>;
  return (
    <span className="flex gap-0.5" title={`Recall ${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cx("h-1.5 w-3 rounded-full", i <= value ? (value >= 4 ? "bg-easy" : value >= 3 ? "bg-medium" : "bg-hard") : "bg-surface-3")} />
      ))}
    </span>
  );
}
