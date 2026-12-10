// Server-only provider calls used by Settings: check a key/model pair, list a key's models.
import Anthropic from "@anthropic-ai/sdk";
import type { Provider } from "./config";

export type ModelOption = { id: string; label: string };

/** Returns an error message, or null when the key can use the model. */
export async function checkModel(provider: Provider, apiKey: string, model: string): Promise<string | null> {
  switch (provider) {
    case "anthropic":
      try {
        await new Anthropic({ apiKey, maxRetries: 0 }).models.retrieve(model);
        return null;
      } catch (e) {
        if (e instanceof Anthropic.AuthenticationError) return "That API key was rejected.";
        if (e instanceof Anthropic.PermissionDeniedError) return "This key doesn't have access to that model.";
        if (e instanceof Anthropic.NotFoundError) return `Model "${model}" isn't available to this key.`;
        if (e instanceof Anthropic.APIError) return `Anthropic error: ${e.message}`;
        throw e;
      }
  }
}

export async function listModels(provider: Provider, apiKey: string): Promise<ModelOption[]> {
  switch (provider) {
    case "anthropic": {
      const out: ModelOption[] = [];
      for await (const m of new Anthropic({ apiKey, maxRetries: 0 }).models.list()) {
        out.push({ id: m.id, label: m.display_name });
      }
      return out;
    }
  }
}
