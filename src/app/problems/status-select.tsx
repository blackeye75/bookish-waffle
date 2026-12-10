"use client";

import { useTransition } from "react";
import { setStatus } from "./actions";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Status"
      defaultValue={status}
      disabled={pending}
      onChange={(e) => start(() => setStatus(id, e.target.value))}
      className="input w-auto py-0.5 text-sm"
    >
      <option value="target">Want to cover</option>
      <option value="aware">Aware of</option>
      <option value="solved">Solved</option>
    </select>
  );
}
