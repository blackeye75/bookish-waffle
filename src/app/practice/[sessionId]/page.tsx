import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Flag, Timer as TimerIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, DifficultyBadge, Page, Progress, cx } from "@/components/ui";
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
  const done = Boolean(s.finished_at);

  return (
    <Page
      title="Practice session"
      description={done ? "This session is finished." : "Solve each problem in the app. It's ticked automatically when you get Accepted on Submit."}
      actions={<Link href="/practice" className="btn-secondary"><ArrowLeft className="size-4" /> All sessions</Link>}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="grid gap-px overflow-hidden bg-line sm:grid-cols-2">
          <div className="bg-surface p-5">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase"><TimerIcon className="size-4 text-subtle" /> {done ? "Time taken" : "Elapsed"}</p>
            <p className="mt-2 font-mono text-3xl font-semibold tracking-tight">
              {done ? formatDuration(Date.parse(s.finished_at!) - Date.parse(s.created_at)) : <Timer start={s.created_at} />}
            </p>
          </div>
          <div className="bg-surface p-5">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase"><CheckCircle2 className="size-4 text-subtle" /> Solved</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{solved}<span className="text-lg font-normal text-subtle"> / {items.length}</span></p>
            <Progress value={solved} max={items.length} className="mt-3" tone="bg-ok" />
          </div>
        </Card>

        <ol className="space-y-3">
          {items.map((i, n) => (
            <li key={i.problems.id}>
              <Card className={cx("flex items-center gap-4 p-4 transition", i.solved && "border-ok/25")}>
                <span className={cx("grid size-9 shrink-0 place-items-center rounded-xl text-sm font-semibold", i.solved ? "bg-ok/15 text-ok" : "bg-surface-3 text-muted")}>
                  {i.solved ? <CheckCircle2 className="size-5" /> : n + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.problems.title}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <DifficultyBadge value={i.problems.difficulty} />
                    <span className={cx("flex items-center gap-1 text-xs", i.solved ? "text-ok" : "text-subtle")}>
                      {i.solved ? <CheckCircle2 className="size-3.5" /> : <Circle className="size-3.5" />} {i.solved ? "Solved" : "Not solved yet"}
                    </span>
                  </div>
                </div>
                {!done && (
                  <Link href={`/problems/${i.problems.id}?practice=${s.id}`} className={i.solved ? "btn-secondary" : "btn"}>
                    {i.solved ? "Open" : "Solve"} <ArrowRight className="size-4" />
                  </Link>
                )}
              </Card>
            </li>
          ))}
        </ol>

        {!done && (
          <form action={finishPractice.bind(null, s.id)} className="flex justify-end">
            <button className="btn-secondary"><Flag className="size-4" /> Finish session</button>
          </form>
        )}
      </div>
    </Page>
  );
}
