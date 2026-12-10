import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Solver } from "./solver";
import { RecallRating } from "./recall-rating";
import { GenerateButton } from "./generate-button";
import { FindSimilarButton } from "./find-similar-button";
import { Canvas } from "./canvas";
import type { TutorMessage } from "./tutor";
import { AddTestForm } from "./add-test-form";
import { addTestCase, deleteTestCase } from "./test-actions";

type Problem = {
  title: string;
  difficulty: string;
  status: string;
  source_url: string | null;
  key_idea: string | null;
  confidence: number | null;
  next_review: string | null;
  statement: string | null;
  problem_patterns: { pattern_id: number; patterns: { name: string } }[];
};

type Similar = { id: string; title: string; difficulty: string; status: string };
const STATUS_ORDER: Record<string, number> = { target: 0, aware: 1, solved: 2 };
const DIFF_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

export default async function SolvePage({ params, searchParams }: PageProps<"/problems/[id]">) {
  const { id } = await params;
  const { practice: p } = await searchParams;
  const practice = typeof p === "string" && /^[0-9a-f-]{36}$/i.test(p) ? p : null;
  const supabase = await createClient();
  const [{ data: problem }, { data: tests }, { data: subs }, { data: ws }, { data: chat }] = await Promise.all([
    supabase
      .from("problems")
      .select("title, difficulty, status, source_url, key_idea, statement, confidence, next_review, problem_patterns(pattern_id, patterns(name))")
      .eq("id", id)
      .maybeSingle<Problem>(),
    supabase.from("test_cases").select("id, input, expected, is_hidden").eq("problem_id", id).order("created_at"),
    supabase
      .from("submissions")
      .select("id, language, verdict, passed, total, created_at")
      .eq("problem_id", id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("workspaces").select("code, canvas").eq("problem_id", id).maybeSingle(),
    supabase
      .from("ai_messages")
      .select("role, mode, content")
      .eq("problem_id", id)
      .order("created_at", { ascending: false })
      .limit(40)
      .returns<TutorMessage[]>(),
  ]);
  if (!problem) notFound();

  // Feature 4: your own problems on the same pattern(s), not-yet-solved first.
  const patternIds = problem.problem_patterns.map((pp) => pp.pattern_id);
  const { data: sameRows } = patternIds.length
    ? await supabase
        .from("problems")
        .select("id, title, difficulty, status, problem_patterns!inner(pattern_id)")
        .in("problem_patterns.pattern_id", patternIds)
        .neq("id", id)
        .limit(100)
        .returns<Similar[]>()
    : { data: [] as Similar[] };
  const similar = [...new Map((sameRows ?? []).map((r) => [r.id, r])).values()]
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty])
    .slice(0, 8);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-6">
        <div className="space-y-2">
          {practice ? (
            <Link href={`/practice/${practice}`} className="text-sm text-neutral-500 hover:underline">← Practice session</Link>
          ) : (
            <Link href="/problems" className="text-sm text-neutral-500 hover:underline">← Problems</Link>
          )}
          <h1 className="text-2xl font-semibold">{problem.title}</h1>
          <p className="flex flex-wrap gap-2 text-sm">
            <span>{problem.difficulty}</span>·<span>{problem.status === "target" ? "want to cover" : problem.status}</span>
            {!practice && <Tags names={problem.problem_patterns.map((pp) => pp.patterns.name)} />}
          </p>
          {practice && (problem.problem_patterns.length > 0 || problem.key_idea) && (
            <details className="text-sm">
              <summary className="cursor-pointer text-neutral-500">Show hints (patterns and key idea)</summary>
              <p className="mt-1 flex flex-wrap gap-2"><Tags names={problem.problem_patterns.map((pp) => pp.patterns.name)} /></p>
              {problem.key_idea && <p className="mt-1"><b>Key idea:</b> {problem.key_idea}</p>}
            </details>
          )}
          <p className="flex gap-4 text-sm">
            {problem.source_url && (
              <a href={problem.source_url} target="_blank" rel="noreferrer" className="hover:underline">Original link ↗</a>
            )}
            <Link href={`/problems/${id}/edit`} className="hover:underline">Edit problem</Link>
          </p>
        </div>

        <section>
          <h2 className="mb-1 font-semibold">Statement</h2>
          {problem.statement ? (
            <p className="whitespace-pre-wrap text-sm">{problem.statement}</p>
          ) : (
            <p className="text-sm text-neutral-500">
              No statement yet. <Link href={`/problems/${id}/edit`} className="underline">Add your notes</Link> or generate one below.
            </p>
          )}
          {problem.key_idea && !practice && <p className="mt-2 text-sm"><b>Key idea:</b> {problem.key_idea}</p>}
        </section>

        <Canvas problemId={id} initial={(ws?.canvas as { elements?: unknown[] } | null) ?? null} />

        <RecallRating problemId={id} confidence={problem.confidence} nextReview={problem.next_review} />

        <section className="space-y-3">
          <h2 className="font-semibold">Test cases ({tests?.length ?? 0})</h2>
          <ol className="space-y-2">
            {tests?.map((t, i) => (
              <li key={t.id} className="rounded border border-neutral-500/20 p-2 text-xs">
                <div className="flex items-center justify-between">
                  <span>Test {i + 1}{t.is_hidden && " · hidden"}</span>
                  <form action={deleteTestCase.bind(null, id, t.id)}>
                    <button className="text-red-600 hover:underline">Delete</button>
                  </form>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2 font-mono">
                  <pre className="max-h-24 overflow-auto whitespace-pre-wrap rounded bg-neutral-500/10 p-1">{t.input || "(no input)"}</pre>
                  <pre className="max-h-24 overflow-auto whitespace-pre-wrap rounded bg-neutral-500/10 p-1">{t.expected}</pre>
                </div>
              </li>
            ))}
          </ol>
          <AddTestForm action={addTestCase.bind(null, id)} />
          <GenerateButton problemId={id} />
        </section>

        <section>
          <h2 className="mb-1 font-semibold">Recent submissions</h2>
          {subs?.length ? (
            <ul className="text-sm">
              {subs.map((s) => (
                <li key={s.id} className={s.verdict === "accepted" ? "text-green-600" : "text-red-600"}>
                  {s.verdict.replace("_", " ")} · {s.passed}/{s.total} · {s.language} ·{" "}
                  <span className="text-neutral-500">{new Date(s.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">None yet.</p>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="font-semibold">Similar problems</h2>
          {similar.length ? (
            <ul className="text-sm">
              {similar.map((s) => (
                <li key={s.id}>
                  <Link href={`/problems/${s.id}${practice ? `?practice=${practice}` : ""}`} className="hover:underline">{s.title}</Link>{" "}
                  <span className="text-xs text-neutral-500">{s.difficulty} · {s.status === "target" ? "want to cover" : s.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">
              {patternIds.length ? "No other problems on this pattern in your list yet." : "Tag this problem with a pattern to see similar ones."}
            </p>
          )}
          <FindSimilarButton problemId={id} />
        </section>
      </div>

      <div>
        <Solver problemId={id} initialDrafts={(ws?.code as Record<string, string>) ?? {}} tutorHistory={(chat ?? []).reverse()} />
      </div>
    </div>
  );
}

function Tags({ names }: { names: string[] }) {
  return names.map((n) => (
    <span key={n} className="rounded bg-neutral-500/15 px-1.5 text-xs leading-5">{n}</span>
  ));
}
