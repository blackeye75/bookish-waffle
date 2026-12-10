import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deleteProblem, updateProblem } from "../actions";
import { ProblemForm } from "../problem-form";

export default async function ProblemPage({ params }: PageProps<"/problems/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: problem }, { data: patterns }] = await Promise.all([
    supabase
      .from("problems")
      .select("title, difficulty, status, source_url, key_idea, statement, problem_patterns(pattern_id)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("patterns").select("id, name").order("sort_order"),
  ]);
  if (!problem) notFound();

  return (
    <div className="space-y-6">
      <Link href="/problems" className="text-sm text-neutral-500 hover:underline">← Problems</Link>
      <h1 className="text-2xl font-semibold">{problem.title}</h1>
      <ProblemForm
        action={updateProblem.bind(null, id)}
        patterns={patterns ?? []}
        problem={{ ...problem, patternIds: problem.problem_patterns.map((pp: { pattern_id: number }) => pp.pattern_id) }}
        submitLabel="Save"
      />
      <form action={deleteProblem.bind(null, id)}>
        <button className="text-sm text-red-600 hover:underline">Delete problem</button>
      </form>
      <p className="text-sm text-neutral-500">The editor, test runner, canvas and AI tutor arrive here in M2–M6.</p>
    </div>
  );
}
