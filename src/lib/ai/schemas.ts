import { z } from "zod";

export const GeneratedProblem = z.object({
  statement: z.string(),
  key_idea: z.string(),
  reference_solution_python: z.string(),
  test_inputs: z.array(z.string()),
});

export const DryRunTrace = z.object({
  code: z.string(),
  input: z.string(),
  steps: z.array(
    z.object({
      line: z.number().int().nullable(),
      note: z.string(),
      vars: z.array(z.object({ name: z.string(), value: z.string() })),
      array: z.object({ name: z.string(), values: z.array(z.string()) }).nullable(),
      pointers: z.array(z.object({ name: z.string(), index: z.number().int() })),
    }),
  ),
  result: z.string(),
});
export type DryRunTrace = z.infer<typeof DryRunTrace>;

export const SimilarProblems = z.object({
  problems: z.array(
    GeneratedProblem.extend({
      title: z.string(),
      difficulty: z.enum(["easy", "medium", "hard"]),
    }),
  ),
});
