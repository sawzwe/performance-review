/**
 * How much a goal counts in the goals score, from its priority. Nobody types a weight:
 * a High goal counts 3x a Low one, and the score is the average over the goals that
 * were rated, so there's no total to keep at 100%.
 */
export const PRIORITY_POINTS = { high: 3, medium: 2, low: 1 } as const;
export type Priority = keyof typeof PRIORITY_POINTS;

export function priorityWeight(p: string | null | undefined): number {
  return PRIORITY_POINTS[(p ?? "medium") as Priority] ?? PRIORITY_POINTS.medium;
}
