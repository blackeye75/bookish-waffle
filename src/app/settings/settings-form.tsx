"use client";

import { useActionState } from "react";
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
    <form action={action} className="max-w-md space-y-3">
      <label className="block text-sm">
        Provider
        <select name="provider" defaultValue={provider} className="input mt-1">
          {providers.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Model
        <input name="model" list="model-options" required defaultValue={model} className="input mt-1 font-mono" />
        <datalist id="model-options">
          {models.map((m) => (
            <option key={m.id} value={m.id}>{m.label}</option>
          ))}
        </datalist>
      </label>
      <label className="block text-sm">
        Your API key {keyLast4 && <span className="text-neutral-500">(saved: ••••{keyLast4})</span>}
        <input
          name="api_key"
          type="password"
          autoComplete="off"
          placeholder={keyLast4 ? "Leave empty to keep the saved key" : "sk-ant-…"}
          className="input mt-1 font-mono"
        />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Checking…" : "Save"}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-green-600">{state.ok}</p>}
      </div>
    </form>
  );
}
