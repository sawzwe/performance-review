/**
 * Rating vs delivery: where each person sits once the year's ratings are in.
 * Lines are the rating scale's cut-offs (2.5 and 3.5) and the share of goals done (50%, 75%).
 * The two "check" zones are where the rating and the evidence disagree:
 * often a lenient or harsh manager, sometimes a real story. People decide; this only points.
 * Pure: no I/O.
 */

export const ZONES = ["over", "well", "under", "check"] as const;
export type Zone = (typeof ZONES)[number];
export type CheckKind = "high" | "low" | null;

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

/** Score band from the rating scale: under 2.5 below, 3.5+ above expectations. */
const scoreBand = (s: number) => (s >= 3.5 ? 2 : s >= 2.5 ? 1 : 0);
/** Delivery band: under 50%, 50-75%, 75%+. No goals counts as mid (nothing to contradict the rating). */
const deliveryBand = (d: number | null) => (d === null ? 1 : d >= 0.75 ? 2 : d >= 0.5 ? 1 : 0);

export function zoneFor(score: number, share: number | null): { zone: Zone; check: CheckKind } {
  const s = scoreBand(score);
  const d = deliveryBand(share);
  if (s === 2 && d === 0) return { zone: "check", check: "high" }; // rated high, little delivered
  if (s === 0 && d === 2) return { zone: "check", check: "low" }; // rated low, but delivered
  if (s === 2 && d === 2) return { zone: "over", check: null };
  if (s === 0 || (s === 1 && d === 0)) return { zone: "under", check: null };
  return { zone: "well", check: null };
}
