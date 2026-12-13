"use client";

import { useFormStatus } from "react-dom";
import { ArrowRight, Loader2 } from "lucide-react";

export function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn w-full py-2.5" disabled={pending}>
      {pending ? <><Loader2 className="size-4 animate-spin" /> {pendingLabel}</> : <>{label} <ArrowRight className="size-4" /></>}
    </button>
  );
}
