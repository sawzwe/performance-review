/**
 * 9-box talent grid: performance (final, calibrated score) across, growth up.
 * Growth uses three signals the system actually records, so every placement can be explained:
 *   stretch goal taken on, cross-team work, and how many goals were actually delivered.
 * Pure: no I/O. The grid suggests a conversation; people decide.
 */

export type Band = 0 | 1 | 2; // low, mid, high

export const BOXES = [
  // [growth band][performance band] -> box key
  ["review", "steady", "expert"], // low growth
  ["support", "core", "strong"], // mid growth
  ["develop", "grow", "star"], // high growth
] as const;

export type BoxKey = (typeof BOXES)[number][number];

/** How each box reads as an action. Order: most urgent to look at first is not implied. */
export const BOX_TONE: Record<BoxKey, "great" | "good" | "neutral" | "watch" | "act"> = {
  star: "great",
  strong: "good",
  grow: "good",
  expert: "neutral",
  core: "neutral",
  steady: "neutral",
  develop: "watch",
  support: "watch",
  review: "act",
};

/** Same cut-offs as the rating scale: under 2.5 is below expectations, 3.5+ exceeds. */
export function performanceBand(score: number): Band {
  if (score >= 3.5) return 2;
  if (score >= 2.5) return 1;
  return 0;
}

export type GrowthInput = {
  goals: { status: string; isStretch: boolean; crossTeam: boolean }[];
};

export type GrowthSignals = {
  stretch: 0 | 0.5 | 1; // 1 = stretch goal done, 0.5 = taken on, not done yet
  crossTeam: 0 | 1;
  delivery: 0 | 0.5 | 1; // share of goals done: 75%+ = 1, 50%+ = 0.5
  done: number;
  total: number;
  points: number; // 0..3
};

export function growthSignals({ goals }: GrowthInput): GrowthSignals {
  const stretchGoals = goals.filter((g) => g.isStretch);
  const stretch = stretchGoals.some((g) => g.status === "done") ? 1 : stretchGoals.some((g) => g.status !== "missed") ? 0.5 : 0;
  const crossTeam = goals.some((g) => g.crossTeam) ? 1 : 0;
  const done = goals.filter((g) => g.status === "done").length;
  const share = goals.length ? done / goals.length : 0;
  const delivery = share >= 0.75 ? 1 : share >= 0.5 ? 0.5 : 0;
  return { stretch, crossTeam, delivery, done, total: goals.length, points: stretch + crossTeam + delivery };
}

/** 2+ points = high growth, 1 to 1.5 = mid, under 1 = low. */
export function growthBand(points: number): Band {
  if (points >= 2) return 2;
  if (points >= 1) return 1;
  return 0;
}

export function boxFor(score: number, points: number): BoxKey {
  return BOXES[growthBand(points)][performanceBand(score)];
}
