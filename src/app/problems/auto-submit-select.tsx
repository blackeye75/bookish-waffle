"use client";

import type { ComponentProps } from "react";

/** A <select> that submits its form on change (GET filters without a button). */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="input w-auto py-1.5" />;
}
