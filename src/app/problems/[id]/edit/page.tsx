import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Page } from "@/components/ui";
import { deleteProblem, updateProblem } from "../../actions";
import { ProblemForm } from "../../problem-form";

export default async function ProblemPage({ params }: PageProps<"/problems/[id]/edit">) {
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
    <Page
      title={`Edit: ${problem.title}`}
      actions={<Link href={`/problems/${id}`} className="btn-secondary"><ArrowLeft className="size-4" /> Back to solving</Link>}
    >
      <Card className="p-6">
        <ProblemForm
          action={updateProblem.bind(null, id)}
          patterns={patterns ?? []}
          problem={{ ...problem, patternIds: problem.problem_patterns.map((pp: { pattern_id: number }) => pp.pattern_id) }}
          submitLabel="Save changes"
        />
      </Card>
      <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 border-err/25 p-5">
        <div>
          <p className="text-sm font-medium">Delete problem</p>
          <p className="text-xs text-muted">Removes it with its tests, submissions, drafts and tutor chat.</p>
        </div>
        <form action={deleteProblem.bind(null, id)}>
          <button className="btn-secondary text-err hover:border-err/40"><Trash2 className="size-4" /> Delete</button>
        </form>
      </Card>
    </Page>
  );
}
