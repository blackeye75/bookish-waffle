"use client";

import { useActionState } from "react";
import type { TestFormState } from "./test-actions";

export function AddTestForm({ action }: { action: (prev: TestFormState, fd: FormData) => Promise<TestFormState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">
          Input (stdin)
          <textarea name="input" rows={3} className="input mt-1 font-mono text-sm" />
        </label>
        <label className="text-sm">
          Expected output
          <textarea name="expected" rows={3} required className="input mt-1 font-mono text-sm" />
        </label>
      </div>
      <div className="flex items-center gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" name="is_hidden" /> Hidden (only used on Submit)
        </label>
        <button className="btn" disabled={pending}>{pending ? "Adding…" : "Add test"}</button>
        {state?.error && <span role="alert" className="text-red-600">{state.error}</span>}
      </div>
    </form>
  );
}
