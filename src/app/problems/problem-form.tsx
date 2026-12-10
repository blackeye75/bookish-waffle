"use client";

import { useActionState } from "react";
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
    <form action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <label className="text-sm">
          Title
          <input name="title" required maxLength={200} defaultValue={problem?.title} className="input mt-1" />
        </label>
        <label className="text-sm">
          Difficulty
          <select name="difficulty" defaultValue={problem?.difficulty ?? "medium"} className="input mt-1">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="text-sm">
          Status
          <select name="status" defaultValue={problem?.status ?? "target"} className="input mt-1">
            <option value="target">Want to cover</option>
            <option value="aware">Aware of</option>
            <option value="solved">Solved</option>
          </select>
        </label>
      </div>
      <label className="block text-sm">
        Link (LeetCode / GFG, optional)
        <input name="source_url" type="url" defaultValue={problem?.source_url ?? ""} className="input mt-1" />
      </label>
      <label className="block text-sm">
        Key idea (one line for the revision sheet)
        <input name="key_idea" defaultValue={problem?.key_idea ?? ""} className="input mt-1" />
      </label>
      {problem && (
        <label className="block text-sm">
          Statement / notes
          <textarea name="statement" rows={6} defaultValue={problem.statement ?? ""} className="input mt-1" />
        </label>
      )}
      <fieldset className="text-sm">
        <legend className="mb-1">Patterns</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {patterns.map((p) => (
            <label key={p.id} className="flex items-center gap-1">
              <input type="checkbox" name="patterns" value={p.id} defaultChecked={problem?.patternIds.includes(p.id)} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-green-600">Saved.</p>}
      </div>
    </form>
  );
}
