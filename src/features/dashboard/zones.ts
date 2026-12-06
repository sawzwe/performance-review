/**
 * The 9-box: performance (final score) across, potential (the manager's Low / Medium /
 * High, rated next to the evidence) up. Performance bands follow the rating scale:
 * below Good (< 2.5), Good (2.5 to < 3.5), Great or better (3.5+).
 * Goals done stays visible as evidence on each person, not as an axis: goals already
 * make up most of the score, so an axis for them would count them twice.
 * Pure: no I/O, tested.
 */

export const BOXES = ["star", "highPerformer", "expert", "rising", "core", "steady", "untapped", "support", "under"] as const;
export type Box = (typeof BOXES)[number];
export type Band = 0 | 1 | 2;
export type Potential = 1 | 2 | 3;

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
export const perfBand = (score: number): Band => (score >= PERF_CUTS[1] ? 2 : score >= PERF_CUTS[0] ? 1 : 0);
export const potentialBand = (p: Potential): Band => (p - 1) as Band;

/** [performance band][potential band] -> box. */
const GRID: Record<Band, Record<Band, Box>> = {
  2: { 2: "star", 1: "highPerformer", 0: "expert" },
  1: { 2: "rising", 1: "core", 0: "steady" },
  0: { 2: "untapped", 1: "support", 0: "under" },
};

export function boxFor(score: number, potential: Potential): Box {
  return GRID[perfBand(score)][potentialBand(potential)];
}

/** Where a box sits: its performance band (column) and potential band (row). */
export function bandsOf(box: Box): { perf: Band; potential: Band } {
  for (const p of [0, 1, 2] as Band[]) for (const g of [0, 1, 2] as Band[]) if (GRID[p][g] === box) return { perf: p, potential: g };
  throw new Error(`Unknown box ${box}`);
}

/** Drives the box colour: going well, the middle, worth a look, or needs help. */
export function toneOf(box: Box): "good" | "neutral" | "check" | "bad" {
  if (box === "star" || box === "highPerformer" || box === "rising") return "good";
  if (box === "untapped") return "check"; // high potential, low score: what's in the way?
  if (box === "under" || box === "support") return "bad";
  return "neutral";
}
