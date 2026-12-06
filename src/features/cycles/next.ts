/**
 * The one next thing to do in the review cycle, for HR and for a manager. Drives the
 * "Next" bar on every cycle page and on HR's dashboard, so there's always a direction.
 * Mirrors the database's own gates: calibration can't start while a manager review is
 * missing; it can't be locked while a decision is pending or a manager hasn't signed off;
 * results can only be published once locked. Pure: no I/O, tested.
 */
export type CycleState = { status: string; missing: number; pending: number; signed: number; signers: number };
export type Next = { step: 1 | 2 | 3 | null; key: string; values?: Record<string, number>; href: string | null };

export function nextForHr(s: CycleState): Next {
  // Before reviews: set the cycle going (the buttons are on the Review cycle page).
  if (s.status === "draft") return { step: null, key: "openGoals", href: "/hr/reviews" };
  if (s.status === "active") return { step: null, key: "startReviews", href: "/hr/reviews" };
  if (s.status === "reviewing") {
    if (s.missing > 0) return { step: 1, key: "collect", values: { n: s.missing }, href: "/hr/reviews" };
    if (s.pending > 0) return { step: 2, key: "decide", values: { n: s.pending }, href: "/hr/fairness" };
    return { step: 3, key: "startCalibration", href: "/hr/calibration" };
  }
  if (s.status === "calibrating") {
    if (s.pending > 0) return { step: 2, key: "decide", values: { n: s.pending }, href: "/hr/fairness" };
    if (s.signed < s.signers) return { step: 3, key: "waitSignOff", values: { n: s.signers - s.signed, signed: s.signed, total: s.signers }, href: "/hr/calibration" };
    return { step: 3, key: "lock", href: "/hr/calibration" };
  }
  if (s.status === "locked") return { step: 3, key: "publish", href: "/hr/calibration" };
  // The year is done: start the next one.
  return { step: null, key: "published", href: "/hr/cycles/new" };
}

export type ManagerState = { status: string; myLeft: number; iSigned: boolean; goalsToAgree: number };

export function nextForManager(s: ManagerState): Next {
  if (s.status === "reviewing" && s.myLeft > 0) return { step: 1, key: "write", values: { n: s.myLeft }, href: "/team" };
  if (s.goalsToAgree > 0 && ["active", "reviewing"].includes(s.status)) return { step: 1, key: "agreeGoals", values: { n: s.goalsToAgree }, href: "/team" };
  if (s.status === "calibrating" && !s.iSigned) return { step: 2, key: "signOff", href: "/team/calibration" };
  if (s.status === "reviewing") return { step: 2, key: "waitCalibration", href: null };
  if (s.status === "calibrating" || s.status === "locked") return { step: 3, key: "waitPublish", href: null };
  if (s.status === "published") return { step: null, key: "published", href: null };
  return { step: null, key: "notYet", href: null };
}
