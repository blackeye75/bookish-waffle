// Revision plan (feature 7): revise everything in the fewest days for a daily time budget.
// Problems are grouped by pattern so each pattern's template is reloaded once.

export type Difficulty = "easy" | "medium" | "hard";
export type PlanProblem = {
  id: string;
  title: string;
  difficulty: Difficulty;
  confidence: number | null;
  next_review: string | null; // YYYY-MM-DD
  pattern: string; // primary pattern name
  patternOrder: number;
};
export type PlanDay = { date: string; minutes: number; items: PlanProblem[] };

/** Recall-only revision: re-derive the approach, skim the code. */
export const MINUTES: Record<Difficulty, number> = { easy: 5, medium: 10, hard: 15 };
const RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };
const conf = (p: PlanProblem) => p.confidence ?? 0;

/** Patterns in revision order; inside each: one easy anchor, then hardest / least confident first. */
export function orderForRevision(problems: PlanProblem[]): PlanProblem[] {
  const groups = new Map<string, PlanProblem[]>();
  for (const p of [...problems].sort((a, b) => a.patternOrder - b.patternOrder)) {
    const g = groups.get(p.pattern);
    if (g) g.push(p);
    else groups.set(p.pattern, [p]);
  }
  return [...groups.values()].flatMap((g) => {
    // Anchor: the easiest problem you know best, to reload the pattern's template.
    const anchor = [...g].sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty] || conf(b) - conf(a))[0];
    const rest = g
      .filter((p) => p !== anchor)
      .sort((a, b) => RANK[b.difficulty] - RANK[a.difficulty] || conf(a) - conf(b));
    return [anchor, ...rest];
  });
}

export function isDue(p: PlanProblem, today: string) {
  return p.next_review !== null && p.next_review <= today;
}

export function addDays(isoDate: string, n: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Due problems first, then the rest; packed into days of at most `minutesPerDay`. */
export function buildPlan(problems: PlanProblem[], minutesPerDay: number, today: string, scope: "all" | "due"): PlanDay[] {
  const pool = scope === "due" ? problems.filter((p) => isDue(p, today)) : problems;
  const ordered = [
    ...orderForRevision(pool.filter((p) => isDue(p, today))),
    ...orderForRevision(pool.filter((p) => !isDue(p, today))),
  ];
  const days: PlanDay[] = [];
  for (const p of ordered) {
    const m = MINUTES[p.difficulty];
    let day = days.at(-1);
    // A problem longer than the whole budget still gets a day of its own.
    if (!day || (day.minutes + m > minutesPerDay && day.items.length)) {
      day = { date: addDays(today, days.length), minutes: 0, items: [] };
      days.push(day);
    }
    day.items.push(p);
    day.minutes += m;
  }
  return days;
}
