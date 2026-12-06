/**
 * The 9-box: performance (final score) across, goals done up. Three bands each:
 *   performance: below Good (< 2.5), Good (2.5 to < 3.5), Great or better (3.5+)
 *   goals done:  under a third, a third to two thirds, two thirds or more
 * Someone with no goals sits in the middle goals band (nothing to contradict the score).
 * The two corners where score and goals disagree are "check" boxes: often a lenient or
 * harsh manager, sometimes a real story. People decide; this only points.
 * Pure: no I/O, tested.
 */

export const BOXES = ["star", "strong", "checkHigh", "delivering", "steady", "behind", "checkLow", "support", "under"] as const;
export type Box = (typeof BOXES)[number];
export type Band = 0 | 1 | 2;

export type GoalLike = { status: string; isStretch: boolean; crossTeam: boolean };

export function delivery(goals: GoalLike[]) {
  const done = goals.filter((g) => g.status === "done").length;
  return {
    done,
    total: goals.length,
    share: goals.length ? done / goals.length : null,
    stretch: goals.some((g) => g.isStretch && g.status === "done") ? ("done" as const) : goals.some((g) => g.isStretch) ? ("taken" as const) : null,
    crossTeam: goals.some((g) => g.crossTeam),
  };
}

export const PERF_CUTS = [2.5, 3.5] as const;
export const GOAL_CUTS = [1 / 3, 2 / 3] as const;
const EPS = 1e-9; // 2 of 3 goals is exactly two thirds: count it as the top band

export const perfBand = (score: number): Band => (score >= PERF_CUTS[1] ? 2 : score >= PERF_CUTS[0] ? 1 : 0);
export const goalBand = (share: number | null): Band => (share === null ? 1 : share >= GOAL_CUTS[1] - EPS ? 2 : share >= GOAL_CUTS[0] - EPS ? 1 : 0);

/** [performance band][goals band] -> box. */
const GRID: Record<Band, Record<Band, Box>> = {
  2: { 2: "star", 1: "strong", 0: "checkHigh" },
  1: { 2: "delivering", 1: "steady", 0: "behind" },
  0: { 2: "checkLow", 1: "support", 0: "under" },
};

export function boxFor(score: number, share: number | null): Box {
  return GRID[perfBand(score)][goalBand(share)];
}

/** Where a box sits: its performance band (column) and goals band (row). */
export function bandsOf(box: Box): { perf: Band; goals: Band } {
  for (const p of [0, 1, 2] as Band[]) for (const g of [0, 1, 2] as Band[]) if (GRID[p][g] === box) return { perf: p, goals: g };
  throw new Error(`Unknown box ${box}`);
}

/** Good news, needs a look, or needs help: drives the box colour. */
export function toneOf(box: Box): "good" | "neutral" | "check" | "bad" {
  if (box === "star" || box === "strong" || box === "delivering") return "good";
  if (box === "checkHigh" || box === "checkLow") return "check";
  if (box === "under" || box === "support" || box === "behind") return "bad";
  return "neutral";
}
