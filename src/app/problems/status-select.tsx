"use client";

import { useTransition } from "react";
import { cx } from "@/components/ui";
import { setStatus } from "./actions";

const TONE: Record<string, string> = { solved: "text-ok", aware: "text-accent-strong", target: "text-muted" };

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Status"
      defaultValue={status}
      disabled={pending}
      onChange={(e) => start(() => setStatus(id, e.target.value))}
      className={cx("input w-auto cursor-pointer py-1 text-xs", TONE[status], pending && "animate-pulse")}
    >
      <option value="target">Want to cover</option>
      <option value="aware">Aware of</option>
      <option value="solved">Solved</option>
    </select>
  );
}
