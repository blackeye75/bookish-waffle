import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, EyeOff, Lightbulb, Pencil, Shuffle, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DifficultyBadge, StatusBadge, Tag, cx } from "@/components/ui";
import { Workspace, type Sample } from "./workspace";
import { RecallRating } from "./recall-rating";
import { GenerateButton } from "./generate-button";
import { FindSimilarButton } from "./find-similar-button";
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
const VERDICT: Record<string, string> = {
  accepted: "Accepted",
  wrong_answer: "Wrong answer",
  runtime_error: "Runtime error",
  time_limit: "Time limit exceeded",
  compile_error: "Compile error",
};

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
      .limit(20),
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
    .slice(0, 12);

  const names = problem.problem_patterns.map((pp) => pp.patterns.name);
  const samples: Sample[] = (tests ?? []).filter((t) => !t.is_hidden).map((t) => ({ input: t.input, expected: t.expected }));

  const description = (
    <div className="space-y-6 p-5">
      <div className="space-y-3">
        <h1 className="text-xl font-semibold tracking-tight">{problem.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DifficultyBadge value={problem.difficulty} />
          <StatusBadge value={problem.status} />
          {!practice && names.map((n) => <Tag key={n}>{n}</Tag>)}
        </div>
      </div>

      {problem.statement ? (
        <Statement text={problem.statement} />
      ) : (
        <div className="rounded-xl border border-dashed border-line-strong p-5 text-sm text-muted">
          {tests?.length ? (
            <>
              No statement yet.{" "}
              <Link href={`/problems/${id}/edit`} className="text-accent hover:underline">Write your own notes</Link> or let AI write an
              original statement with test cases:
            </>
          ) : (
            <>
              This problem is new, so AI is writing an original statement and test cases for it. You can also{" "}
              <Link href={`/problems/${id}/edit`} className="text-accent hover:underline">write your own notes</Link>.
            </>
          )}
          <div className="mt-4"><GenerateButton problemId={id} auto={!tests?.length} /></div>
        </div>
      )}

      {(problem.key_idea || (practice && names.length > 0)) &&
        (practice ? (
          <details className="group rounded-xl border border-line bg-surface-2">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
              <Lightbulb className="size-4 text-medium" /> Show hints
              <span className="ml-auto text-xs text-subtle group-open:hidden">patterns and key idea</span>
            </summary>
            <div className="space-y-3 border-t border-line px-4 py-3 text-sm">
              {names.length > 0 && <div className="flex flex-wrap gap-1.5">{names.map((n) => <Tag key={n}>{n}</Tag>)}</div>}
              {problem.key_idea && <p>{problem.key_idea}</p>}
            </div>
          </details>
        ) : (
          problem.key_idea && (
            <div className="flex gap-3 rounded-xl border border-medium/20 bg-medium/5 p-4 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-medium" />
              <div><p className="font-medium text-medium">Key idea</p><p className="mt-1 text-fg/90">{problem.key_idea}</p></div>
            </div>
          )
        ))}

      <RecallRating problemId={id} confidence={problem.confidence} nextReview={problem.next_review} />
    </div>
  );

  const testsPanel = (
    <div className="space-y-5 p-5">
      <div>
        <h2 className="font-semibold">Test cases</h2>
        <p className="mt-0.5 text-xs text-muted">Visible tests run on Run. All tests, hidden included, run on Submit.</p>
      </div>
      {tests?.length ? (
        <ol className="space-y-3">
          {tests.map((t, i) => (
            <li key={t.id} className="rounded-xl border border-line bg-surface-2">
              <div className="flex items-center justify-between border-b border-line px-3 py-2 text-xs">
                <span className="flex items-center gap-2 font-medium">
                  Case {i + 1}
                  {t.is_hidden && <span className="flex items-center gap-1 rounded bg-surface-3 px-1.5 py-0.5 text-muted"><EyeOff className="size-3" /> hidden</span>}
                </span>
                <form action={deleteTestCase.bind(null, id, t.id)}>
                  <button className="btn-ghost px-1.5 py-1 text-xs hover:text-err" aria-label={`Delete case ${i + 1}`}><Trash2 className="size-3.5" /></button>
                </form>
              </div>
              <div className="grid gap-px bg-line sm:grid-cols-2">
                <IoBlock label="Input" text={t.input || "(no input)"} />
                <IoBlock label="Expected" text={t.expected} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">No test cases yet.</p>
      )}
      <div className="rounded-xl border border-line p-4">
        <h3 className="mb-3 text-sm font-medium">Add a test case</h3>
        <AddTestForm action={addTestCase.bind(null, id)} />
      </div>
      {problem.statement && <GenerateButton problemId={id} />}
    </div>
  );

  const submissions = (
    <div className="p-5">
      <h2 className="mb-4 font-semibold">Submissions</h2>
      {subs?.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {subs.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className={cx("grid size-6 place-items-center rounded-full", s.verdict === "accepted" ? "bg-ok/15 text-ok" : "bg-err/15 text-err")}>
                {s.verdict === "accepted" ? <Check className="size-3.5" /> : <X className="size-3.5" />}
              </span>
              <span className={cx("font-medium", s.verdict === "accepted" ? "text-ok" : "text-err")}>{VERDICT[s.verdict] ?? s.verdict}</span>
              <span className="text-xs text-muted tabular-nums">{s.passed}/{s.total}</span>
              <span className="ml-auto flex items-center gap-3 text-xs text-muted">
                <span className="rounded bg-surface-3 px-1.5 py-0.5 capitalize">{s.language}</span>
                <time dateTime={s.created_at} className="tabular-nums">{new Date(s.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">No submissions yet. Hit Submit when you&apos;re ready.</p>
      )}
    </div>
  );

  const similarPanel = (
    <div className="space-y-5 p-5">
      <div>
        <h2 className="font-semibold">Similar problems</h2>
        <p className="mt-0.5 text-xs text-muted">From your list, on the same pattern{names.length > 1 ? "s" : ""}. Unsolved first.</p>
      </div>
      {similar.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {similar.map((s) => (
            <li key={s.id}>
              <Link href={`/problems/${s.id}${practice ? `?practice=${practice}` : ""}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-surface-2">
                <span className="truncate font-medium">{s.title}</span>
                <span className="flex shrink-0 items-center gap-2"><StatusBadge value={s.status} /><DifficultyBadge value={s.difficulty} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">
          {patternIds.length ? "No other problems on this pattern in your list yet." : "Tag this problem with a pattern to see similar ones."}
        </p>
      )}
      <FindSimilarButton problemId={id} />
    </div>
  );

  return (
    <div className="flex flex-col lg:h-dvh">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Link
          href={practice ? `/practice/${practice}` : "/problems"}
          className="btn-ghost px-2"
          aria-label={practice ? "Back to practice session" : "Back to problems"}
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">{practice ? "Session" : "Problems"}</span>
        </Link>
        <span className="h-5 w-px bg-line" />
        <span className="min-w-0 truncate text-sm font-medium">{problem.title}</span>
        {practice && (
          <span className="hidden items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs text-accent-strong sm:flex">
            <Shuffle className="size-3" /> Practice
          </span>
        )}
        <span className="ml-auto flex items-center gap-1">
          {problem.source_url && (
            <a href={problem.source_url} target="_blank" rel="noreferrer" className="btn-ghost"><ExternalLink className="size-4" /><span className="hidden md:inline">Original</span></a>
          )}
          <Link href={`/problems/${id}/edit`} className="btn-ghost"><Pencil className="size-4" /><span className="hidden md:inline">Edit</span></Link>
        </span>
      </header>
      <Workspace
        problemId={id}
        initialDrafts={(ws?.code as Record<string, string>) ?? {}}
        tutorHistory={(chat ?? []).reverse()}
        canvas={(ws?.canvas as { elements?: unknown[] } | null) ?? null}
        samples={samples}
        counts={{ tests: tests?.length ?? 0, submissions: subs?.length ?? 0, similar: similar.length }}
        panels={{ description, tests: testsPanel, submissions, similar: similarPanel }}
      />
    </div>
  );
}

// Plain-text statements: give "Example 1", "Input format", "Constraints"… a heading look.
const HEADING = /^(example \d+|examples?|input( format)?|output( format)?|constraints|explanation|note|follow[- ]up)\s*:?$/i;

function Statement({ text }: { text: string }) {
  return (
    <div className="space-y-0.5 text-[14.5px] leading-6 text-fg/90">
      {text.split("\n").map((line, i) =>
        HEADING.test(line.trim()) ? (
          <p key={i} className="pt-3 font-semibold text-fg first:pt-0">{line}</p>
        ) : line.trim() ? (
          <p key={i} className="whitespace-pre-wrap">{line}</p>
        ) : (
          <div key={i} className="h-2" />
        ),
      )}
    </div>
  );
}

function IoBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="bg-surface-2 px-3 py-2">
      <p className="mb-1 text-[11px] tracking-wide text-subtle uppercase">{label}</p>
      <pre className="max-h-32 overflow-auto font-mono text-xs whitespace-pre-wrap text-fg/90">{text}</pre>
    </div>
  );
}
