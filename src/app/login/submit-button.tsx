"use client";

import { useFormStatus } from "react-dom";
import { ArrowRight, Loader2 } from "lucide-react";

export function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn w-full py-2.5" disabled={pending}>
      {pending ? <><Loader2 className="size-4 animate-spin" /> Sending link…</> : <>Send magic link <ArrowRight className="size-4" /></>}
    </button>
  );
}
