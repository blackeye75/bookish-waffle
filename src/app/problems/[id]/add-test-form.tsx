"use client";

import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Alert } from "@/components/ui";
import type { TestFormState } from "./test-actions";

export function AddTestForm({ action }: { action: (prev: TestFormState, fd: FormData) => Promise<TestFormState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Input (stdin)</span>
          <textarea name="input" rows={3} className="input font-mono text-[13px]" />
        </label>
        <label>
          <span className="label">Expected output</span>
          <textarea name="expected" rows={3} required className="input font-mono text-[13px]" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="chip">
          <input type="checkbox" name="is_hidden" className="sr-only" /> Hidden (only used on Submit)
        </label>
        <button className="btn ml-auto" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add test
        </button>
      </div>
      {state?.error && <Alert>{state.error}</Alert>}
    </form>
  );
}
