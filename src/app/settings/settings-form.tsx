"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui";
import { saveAiSettings } from "./actions";
import type { ModelOption } from "@/lib/ai/providers";

export function SettingsForm({
  providers,
  provider,
  model,
  keyLast4,
  models,
}: {
  providers: { id: string; label: string }[];
  provider: string;
  model: string;
  keyLast4: string | null;
  models: ModelOption[];
}) {
  const [state, action, pending] = useActionState(saveAiSettings, null);

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Provider</span>
          <select name="provider" defaultValue={provider} className="input">
            {providers.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Model</span>
          <input name="model" list="model-options" required defaultValue={model} className="input font-mono" />
          <datalist id="model-options">
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </datalist>
        </label>
      </div>
      <label className="block">
        <span className="label">Your API key {keyLast4 && <span className="normal-case tracking-normal text-subtle">· saved ••••{keyLast4}</span>}</span>
        <input
          name="api_key"
          type="password"
          autoComplete="off"
          placeholder={keyLast4 ? "Leave empty to keep the saved key" : "sk-ant-…"}
          className="input font-mono"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Checking key…" : "Save settings"}
        </button>
        {state?.error && <Alert>{state.error}</Alert>}
        {state?.ok && <Alert tone="ok">{state.ok}</Alert>}
      </div>
    </form>
  );
}
