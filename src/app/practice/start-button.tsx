"use client";

import { useFormStatus } from "react-dom";
import { Loader2, Play } from "lucide-react";

export function StartButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn w-full py-2.5 sm:w-auto" disabled={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4 fill-current" />} Start practice
    </button>
  );
}
