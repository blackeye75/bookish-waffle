import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, buildPlan, orderForRevision, type PlanProblem } from "./revision-plan.ts";

let n = 0;
const P = (pattern: string, patternOrder: number, difficulty: PlanProblem["difficulty"], confidence: number | null = null, next_review: string | null = null): PlanProblem => ({
  id: String(++n), title: `${pattern}-${difficulty}-${confidence}`, difficulty, confidence, next_review, pattern, patternOrder,
});

test("groups by pattern order; easy anchor first, then hardest / least confident", () => {
  const out = orderForRevision([
    P("Sliding Window", 30, "medium", 4),
    P("Two Pointers", 20, "hard", 2),
    P("Two Pointers", 20, "easy", 5),
    P("Two Pointers", 20, "easy", 1),
    P("Two Pointers", 20, "hard", 0),
  ]).map((p) => p.title);
  assert.deepEqual(out, [
    "Two Pointers-easy-5", // anchor: easiest, best known
    "Two Pointers-hard-0",
    "Two Pointers-hard-2",
    "Two Pointers-easy-1",
    "Sliding Window-medium-4",
  ]);
});

test("due problems come first and days respect the budget", () => {
  const today = "2026-12-10";
  const days = buildPlan(
    [P("A", 1, "medium"), P("A", 1, "medium"), P("B", 2, "hard", 3, "2026-12-01"), P("A", 1, "easy")],
    20,
    today,
    "all",
  );
  assert.equal(days[0].items[0].pattern, "B"); // overdue first
  // day 1: overdue hard (15) + A's easy anchor (5); day 2: the two A mediums (10 + 10)
  assert.deepEqual(days.map((d) => d.minutes), [20, 20]);
  assert.deepEqual(days.map((d) => d.date), ["2026-12-10", "2026-12-11"]);
  assert.deepEqual(days[1].items.map((p) => p.difficulty), ["medium", "medium"]);
  assert.ok(days.every((d) => d.minutes <= 20));
});

test("scope=due keeps only due problems; oversized item gets its own day", () => {
  const days = buildPlan([P("A", 1, "hard", 0, "2026-12-10"), P("A", 1, "easy", 0, "2026-12-30")], 10, "2026-12-10", "due");
  assert.equal(days.length, 1);
  assert.equal(days[0].minutes, 15);
});

test("addDays crosses month and year", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
