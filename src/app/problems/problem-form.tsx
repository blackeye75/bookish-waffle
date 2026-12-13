"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui";
import type { FormState } from "./actions";

type Pattern = { id: number; name: string };
type Problem = {
  title: string;
  difficulty: string;
  status: string;
  source_url: string | null;
  key_idea: string | null;
  statement: string | null;
  patternIds: number[];
};

export function ProblemForm({
  action,
  patterns,
  problem,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  patterns: Pattern[];
  problem?: Problem;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_160px_180px]">
        <label>
          <span className="label">Title</span>
          <input name="title" required maxLength={200} defaultValue={problem?.title} placeholder="e.g. Two Sum" className="input" />
        </label>
        <label>
          <span className="label">Difficulty</span>
          <select name="difficulty" defaultValue={problem?.difficulty ?? "medium"} className="input">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label>
          <span className="label">Status</span>
          <select name="status" defaultValue={problem?.status ?? "target"} className="input">
            <option value="target">Want to cover</option>
            <option value="aware">Aware of</option>
            <option value="solved">Solved</option>
          </select>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Link <span className="normal-case tracking-normal text-subtle">(optional)</span></span>
          <input name="source_url" type="url" defaultValue={problem?.source_url ?? ""} placeholder="https://leetcode.com/problems/…" className="input" />
        </label>
        <label>
          <span className="label">Key idea <span className="normal-case tracking-normal text-subtle">(one line for revision)</span></span>
          <input name="key_idea" defaultValue={problem?.key_idea ?? ""} placeholder="e.g. Hash map of value → index" className="input" />
        </label>
      </div>
      {problem && (
        <label className="block">
          <span className="label">Statement / notes</span>
          <textarea name="statement" rows={8} defaultValue={problem.statement ?? ""} className="input font-mono text-[13px] leading-relaxed" />
        </label>
      )}
      <fieldset>
        <legend className="label">Patterns</legend>
        <div className="flex flex-wrap gap-2">
          {patterns.map((p) => (
            <label key={p.id} className="chip">
              <input type="checkbox" name="patterns" value={p.id} defaultChecked={problem?.patternIds.includes(p.id)} className="sr-only" />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <button className="btn" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Saving…" : submitLabel}
        </button>
        {state?.error && <Alert>{state.error}</Alert>}
        {state?.ok && <Alert tone="ok">Saved.</Alert>}
      </div>
    </form>
  );
}
