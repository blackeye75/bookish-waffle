import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { finishPractice } from "../actions";
import { Timer, formatDuration } from "./timer";

type Session = {
  id: string;
  created_at: string;
  finished_at: string | null;
  practice_items: { position: number; solved: boolean; problems: { id: string; title: string; difficulty: string } }[];
};

export default async function PracticeSessionPage({ params }: PageProps<"/practice/[sessionId]">) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase
    .from("practice_sessions")
    .select("id, created_at, finished_at, practice_items(position, solved, problems(id, title, difficulty))")
    .eq("id", sessionId)
    .maybeSingle<Session>();
  if (!s) notFound();

  const items = [...s.practice_items].sort((a, b) => a.position - b.position);
  const solved = items.filter((i) => i.solved).length;

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/practice" className="text-sm text-neutral-500 hover:underline">← Practice</Link>
      <div className="flex items-baseline gap-4">
        <h1 className="text-2xl font-semibold">Practice session</h1>
        <span className="text-sm">
          {s.finished_at ? (
            <>Took {formatDuration(Date.parse(s.finished_at) - Date.parse(s.created_at))}</>
          ) : (
            <>Elapsed <Timer start={s.created_at} /></>
          )}
        </span>
        <span className="text-sm">{solved}/{items.length} solved</span>
      </div>

      <ol className="space-y-2">
        {items.map((i, n) => (
          <li key={i.problems.id} className="flex items-center gap-3 rounded border border-neutral-500/30 p-3">
            <span className="text-neutral-500">{n + 1}.</span>
            <span className="font-medium">{i.problems.title}</span>
            <span className="text-xs text-neutral-500">{i.problems.difficulty}</span>
            <span className="ml-auto flex items-center gap-3">
              {i.solved && <span className="text-sm text-green-600">✓ solved</span>}
              {!s.finished_at && (
                <Link href={`/problems/${i.problems.id}?practice=${s.id}`} className="btn">
                  {i.solved ? "Open" : "Solve"}
                </Link>
              )}
            </span>
          </li>
        ))}
      </ol>

      {!s.finished_at && (
        <form action={finishPractice.bind(null, s.id)}>
          <button className="rounded border border-neutral-500/40 px-3 py-1.5 text-sm">Finish session</button>
        </form>
      )}
      <p className="text-xs text-neutral-500">A problem is ticked when you get Accepted on Submit while the session is open.</p>
    </div>
  );
}
