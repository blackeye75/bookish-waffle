import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { aiErrorMessage, fallbackParams, getAi } from "@/lib/ai/server";
import { clip, textAfterFallback } from "@/lib/ai/content";
import { isLanguage, LANGUAGES } from "@/lib/languages";

const MODES = {
  hint: {
    ask: "Give me the next hint.",
    rule: "Give the next hint on a ladder: (1) a nudge on what to notice, (2) the pattern and approach, (3) pseudo-code. Look at the hints already given in this conversation and go exactly one level further. End with a question that makes the student think.",
  },
  analogy: {
    ask: "Explain this problem with an everyday analogy.",
    rule: "Explain the problem and its key pattern with one everyday analogy, then map each part of the analogy back to the algorithm (what is the window, the pointer, the stack…). Finish with the time and space complexity in one line.",
  },
  review: {
    ask: "Review my code.",
    rule: "Review the student's current code: is it correct, bugs with line numbers, missed edge cases, time and space complexity, and one concrete improvement. Do not rewrite the whole solution.",
  },
  chat: { ask: "", rule: "Answer the student's question about this problem." },
} as const;
type Mode = keyof typeof MODES;

const SYSTEM = `You are a DSA tutor inside a practice app. The student is solving the problem below. Your goal is that they understand it, not that they receive an answer.
- Don't give a full solution or complete code unless the student explicitly asks for it.
- Be concise: short paragraphs. Markdown is rendered, so use **bold**, bullet lists and fenced code blocks (with a language) where they help.
- Refer to the student's code by line number when relevant.`;

const json = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { problemId, mode, message, code, language, lastRun } = body ?? {};
  if (typeof problemId !== "string" || !/^[0-9a-f-]{36}$/i.test(problemId)) return json(400, "Bad problem id.");
  if (typeof mode !== "string" || !Object.hasOwn(MODES, mode)) return json(400, "Unknown mode.");
  if (typeof message !== "string" || message.length > 4000) return json(400, "Message too long.");
  if (mode === "chat" && !message.trim()) return json(400, "Type a question.");
  if (typeof language !== "string" || !isLanguage(language)) return json(400, "Unknown language.");
  if (typeof code !== "string" || code.length > 64_000) return json(400, "Code too long.");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return json(401, "Signed out.");

  const [{ data: problem }, { data: history }] = await Promise.all([
    supabase
      .from("problems")
      .select("title, difficulty, statement, key_idea, problem_patterns(patterns(name))")
      .eq("id", problemId)
      .maybeSingle<{ title: string; difficulty: string; statement: string | null; key_idea: string | null; problem_patterns: { patterns: { name: string } }[] }>(),
    supabase
      .from("ai_messages")
      .select("role, content")
      .eq("problem_id", problemId)
      .neq("mode", "dry_run")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (!problem) return json(404, "Problem not found.");
  const ai = await getAi();
  if ("error" in ai) return json(400, ai.error);

  const m = MODES[mode as Mode];
  const ask = message.trim() || m.ask;
  const past = (history ?? []).reverse();
  while (past[0]?.role === "assistant") past.shift(); // conversation must start with the student
  const system = `${SYSTEM}

Current request type: ${m.rule}

<problem title="${problem.title}" difficulty="${problem.difficulty}" patterns="${problem.problem_patterns.map((p) => p.patterns.name).join(", ")}">
${clip(problem.statement, 8000) || "(no statement saved; assume the standard version of this problem)"}
</problem>`;
  const turn = `${ask}

<current_code language="${LANGUAGES[language].label}">
${clip(code, 20_000)}
</current_code>${lastRun ? `\n\n<last_run>\n${clip(lastRun, 4000)}\n</last_run>` : ""}`;

  await supabase.from("ai_messages").insert({ problem_id: problemId, role: "user", mode, content: ask });

  const stream = ai.client.beta.messages.stream({
    model: ai.model,
    max_tokens: 16000,
    ...fallbackParams(ai.model),
    system,
    messages: [...past.map((h) => ({ role: h.role as "user" | "assistant", content: h.content })), { role: "user", content: turn }],
  });

  const enc = new TextEncoder();
  const out = new ReadableStream({
    async start(controller) {
      const send = (e: object) => controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
      try {
        for await (const ev of stream) {
          // A server-side fallback took over: drop what the declining model wrote.
          if (ev.type === "content_block_start" && ev.content_block.type === "fallback") send({ t: "reset" });
          else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send({ t: "text", v: ev.delta.text });
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          send({ t: "error", v: "The model declined this request." });
        } else {
          await supabase
            .from("ai_messages")
            .insert({ problem_id: problemId, role: "assistant", mode, content: textAfterFallback(final.content) });
          send({ t: "done" });
        }
      } catch (e) {
        send({ t: "error", v: aiErrorMessage(e) });
      }
      controller.close();
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(out, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
