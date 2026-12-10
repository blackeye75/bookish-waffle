# DSA Tracker — Architecture & Plan

Personal-first SaaS for tracking, solving, practising and revising DSA problems.
Stack: **Next.js (App Router, TypeScript)** + **Supabase (Auth, Postgres, RLS)** + **Judge0** (code runner) + **Claude API** (AI tutor).

## 1. Feature → how it is built

| # | Feature | Built with |
|---|---------|-----------|
| 1 | Record problems as `aware` / `solved` / `target` | `problems` table + `status` enum, tagged with `patterns` |
| 2 | Solve in-app | Monaco editor → `/api/run` → Judge0 runs code against `test_cases` |
| 3 | Practice: pick 1–4 random problems | `pick_practice()` SQL function (weighted to weak problems) → `practice_sessions` |
| 4 | Similar problems + canvas | Same-pattern problems from your list first, then Claude generates new ones; Excalidraw canvas saved in `workspaces.canvas` |
| 5 | Your level | `user_level` + `pattern_stats` SQL views |
| 6 | AI tutor (doubts, dry run, analogy, visuals) | `/api/tutor` streams Claude; dry run returns a JSON step trace rendered as an animation |
| 7 | Revision sheet + fastest revision plan | SM-2 spaced repetition (`record_review()`), plan packs problems by pattern into daily time budgets |

## 2. System diagram

```
Browser (Next.js client)
  ├─ Monaco editor ─┐
  ├─ Excalidraw ────┤ autosave → Supabase (workspaces)
  └─ Tutor chat ────┘
        │
Next.js route handlers (server only, hold secrets)
  ├─ /api/run      → Judge0 (sample tests)
  ├─ /api/submit   → Judge0 (all tests, hidden ones too) → submissions
  ├─ /api/tutor    → Claude (streaming)
  └─ /api/generate → Claude (statement / test cases / similar problems, structured output)
        │
Supabase Postgres (RLS: every row has user_id = auth.uid())
```

Never run user code inside Next.js. Judge0 sandboxes it. Self-host Judge0 CE with Docker, or use the hosted API while you build.

## 3. Data model

See `supabase/migrations/0001_init.sql`. Tables:

- `patterns`: two pointers, sliding window, prefix sum, Kadane, etc. `sort_order` is the order to revise them in.
- `problems`: your list. Holds status, difficulty, statement, `key_idea` (the one-line trick, shown on the revision sheet) and SM-2 fields (`ease`, `interval_days`, `reps`, `next_review`).
- `problem_patterns`: links problems to patterns (many-to-many).
- `test_cases`: inputs and expected outputs (`is_hidden` ones run only on submit).
- `submissions`: every run verdict.
- `workspaces`: per problem, your code drafts by language plus the canvas JSON (Excalidraw elements).
- `practice_sessions` / `practice_items`: a practice round and the problems in it.
- `ai_messages`: tutor history per problem.

Views and functions:
- `user_level`: score = easy×1 + medium×3 + hard×6, plus how many patterns you cover. Level goes Beginner → Intermediate → Advanced → Expert.
- `pattern_stats`: solved / target / aware / due counts and average confidence per pattern. This drives the dashboard heatmap and spots weak patterns.
- `pick_practice(n, pattern_slugs, difficulties)`: random picks that lean toward low-confidence problems.
- `record_review(problem_id, quality 0–5)`: SM-2 update that sets the next review date.

## 4. Getting problem statements without copying LeetCode/GFG

You can't scrape LeetCode or GFG problem text (their terms forbid it, and the text is copyrighted). So:
1. Store only the title and a `source_url` link. You still solve in-app.
2. Either paste your own notes as the statement, or click **Generate**: Claude writes an *original* statement for the same problem plus inputs.
3. To get trustworthy expected outputs, Claude also writes a brute-force reference solution. Run it through Judge0 on the generated inputs and store what it prints as `expected`. Don't trust expected outputs Claude writes by hand.

Judge0 runs stdin→stdout programs, so a problem's starter code wraps the function with input parsing. Generate that wrapper per language along with the statement.

## 5. AI tutor (feature 6)

`/api/tutor` takes `{problemId, mode, message}`. The server loads the statement, your current code, your last verdict and the chat history, then streams from Claude (`claude-opus-5-5`, adaptive thinking, streaming). Turn on server-side refusal fallbacks (`fallbacks: "default"`).

Modes (each a system-prompt section):
- **hint**: a hint ladder (nudge, then approach, then pseudo-code). It never gives the full solution unless you ask.
- **dry_run**: structured output `{steps: [{line, vars, array, pointers, note}]}`. A React `<DryRun>` component animates it with framer-motion: array cells, moving pointer arrows, a variable panel, and play/step controls. That is the in-app "motion graphic".
- **analogy**: an everyday analogy for the pattern.
- **review**: complexity, edge cases, bugs in your code.
- **chat**: free-form doubts.

Rendered MP4 videos (e.g. Remotion) come later. The animated dry run covers the need without a render pipeline.

### Model and key per user (built in M1)

Each user picks a provider and a model in **Settings**, and can save their own API key:
- **Own key:** any model that key can access. The model list comes live from the provider (Anthropic Models API), and saving checks the key and model with a real call. The user's account pays.
- **No key, paid plan:** only the models in `PLAN_MODELS[plan]` (`src/lib/ai/config.ts`). The app's `ANTHROPIC_API_KEY` pays.
- **No key, free plan:** AI features ask the user to add a key.

`resolveAi()` makes that decision. Keys are AES-256-GCM encrypted on the server with `APP_ENCRYPTION_KEY` and stored in `ai_settings`. The browser only ever sees the last 4 characters. Plans live in `subscriptions`, which users can read but not write, so nobody can upgrade themselves. Adding another provider (OpenAI, Gemini) means one entry in `PROVIDERS` plus one `case` in `src/lib/ai/providers.ts`.

## 6. Similar problems (feature 4)

1. Query your own problems that share a pattern with the current one, unsolved first.
2. **Find more** asks `/api/generate` for N new problems in the same pattern, at your level from `user_level`. Each comes as an original statement plus tests, verified through the reference-solution step in §4, and is saved as `status = 'target'`.
3. Every problem page has a canvas (Excalidraw). It autosaves to `workspaces.canvas`.

## 7. Revision plan (feature 7)

- After solving or reviewing, you rate recall 0–5. `record_review()` runs SM-2, which pushes the next review out as you get it right.
- **Revision sheet** (`/revise`): problems grouped by pattern in `sort_order`, each row showing title, difficulty, `key_idea` and due date. Print-friendly.
- **Plan generator** for "revise everything in minimum time": pick a daily minutes budget. Problems are grouped by pattern so each pattern's template is reloaded once. Within a pattern: one easy anchor first, then the rest from hardest and least confident down. Recall-only estimates are 5/10/15 min (easy/medium/hard). Pack groups into days in order. The output is a day-by-day list. Already-due problems go first.

## 8. App routes

```
app/
  login/                    Supabase auth (email magic link / GitHub)
  dashboard/                level, pattern heatmap, due today
  problems/                 list, filters, add/edit, bulk add
  problems/[id]/            statement | Monaco + Run/Submit | tabs: Tests, Canvas, Tutor, Similar
  practice/                 choose N (1–4), patterns, difficulty → create session
  practice/[sessionId]/     the picked problems, each opening the solver
  revise/                   revision sheet + plan generator
  api/run, api/submit, api/tutor, api/generate
lib/supabase/{client,server}.ts   @supabase/ssr helpers
```

Packages: `@supabase/ssr`, `@supabase/supabase-js`, `@anthropic-ai/sdk`, Tailwind (installed). Added since: `@monaco-editor/react` (M2), `zod` (M5), `@excalidraw/excalidraw` (M6). framer-motion turned out unnecessary (CSS transitions).

Env: see `.env.example`. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, plus server-only `APP_ENCRYPTION_KEY`, `ANTHROPIC_API_KEY`, `JUDGE0_URL`, `JUDGE0_KEY`.

## 9. Build order

1. **M1, tracking (features 1, 5) — done:** Next.js 16 app, magic-link auth, problems add/edit/delete with patterns and status filters, dashboard (level + per-pattern stats), Settings for model + own API key.
2. **M2, solver (feature 2) — done:** `/problems/[id]` is the solver: statement, test cases (visible + hidden), Monaco editor in Python / C++ / Java / JavaScript, Run (sample tests or custom input), Submit (all tests, saved to `submissions`, marks the problem solved on accept), draft autosave. Editing moved to `/problems/[id]/edit`. Run/Submit are server actions (`solve-actions.ts`) instead of `/api/*` routes; the Judge0 logic is in `src/lib/judge.ts`.
3. **M3, practice (feature 3) — done:** `/practice` picks 1–4 problems filtered by status, difficulty and pattern (`start_practice` creates the session and its items in one transaction). `/practice/[id]` shows a timer, the picked problems and progress. Solving from a session hides pattern tags and the key idea behind "Show hints". An accepted Submit ticks the problem in every unfinished session (`mark_practice_solved`).
4. **M4, revision (feature 7) — done:** every problem page has a 0–5 recall rating (calls `record_review`, shows the next review date). `/revise` has the **Sheet** (solved + aware problems grouped under their earliest pattern, with key idea, confidence and due date; printable) and the **Plan** (pick minutes per day and everything-or-only-due; `src/lib/revision-plan.ts` packs due problems first, then pattern by pattern with an easy anchor, into day cards).
5. **M5, AI (feature 6) — done:** "Generate statement & tests" (`generateProblem` server action: original statement + key idea + inputs via structured output, expected outputs from running the model's Python reference solution on Judge0; fills only empty fields; first 2 tests visible, rest hidden). AI tutor on the problem page: Hint (laddered), Analogy, Review my code, free-form questions (streamed from `/api/tutor` as NDJSON, history in `ai_messages`), and Dry run (`dryRun` server action → `<DryRun>`: code line highlight, array cells, pointer arrows that slide between indices, changed values highlighted, play/step/scrub). Uses the model + key from Settings; `fallbacks: "default"` only on models that accept it. No framer-motion needed: CSS transitions do the motion.
6. **M6, similar + canvas (feature 4) — done:** "Similar problems" on each problem page lists your own problems sharing a pattern (want-to-cover first, then by difficulty). "Find 3 more like this with AI" (`findSimilar`) generates new problems at your level (from `user_level`), skipping titles you already have; each gets an original statement, key idea, the same pattern tags, and tests verified by running a reference solution; saved as want-to-cover. Canvas: Excalidraw (MIT; tldraw needs a paid licence key in production), lazy-loaded, autosaved to `workspaces.canvas` 1.5 s after the drawing changes (image tool hidden: images aren't persisted).
7. **Later, SaaS:** Stripe plans, per-user AI and Judge0 usage limits, shared problem catalog.
