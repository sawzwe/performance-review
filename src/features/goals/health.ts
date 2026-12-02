/**
 * Goal health: estimates are ranges, so small overruns are fine; big ones need a conversation.
 * Pure function, no I/O.
 */
export type GoalForHealth = {
  status: string;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  estimateDays: number | null;
  lateReason: string | null;
};

export type GoalHealth =
  | { state: "ok" }
  | { state: "done_on_time" }
  | { state: "done_late_explained"; daysLate: number }
  | { state: "needs_reason"; daysLate: number } // late or blocked without a reason
  | { state: "at_risk"; overrun: number } // about 2x the estimate
  | { state: "needs_conversation"; overrun: number }; // 4x+ the estimate, or blocked

const DAY = 86_400_000;
const days = (a: string, b: Date) => Math.round((b.getTime() - new Date(a).getTime()) / DAY);

export const AT_RISK_OVERRUN = 2;
export const CONVERSATION_OVERRUN = 4;

export function goalHealth(g: GoalForHealth, today: Date = new Date()): GoalHealth {
  if (g.status === "done") {
    if (g.dueDate && g.completedAt && g.completedAt > g.dueDate) {
      const daysLate = Math.round((new Date(g.completedAt).getTime() - new Date(g.dueDate).getTime()) / DAY);
      return g.lateReason ? { state: "done_late_explained", daysLate } : { state: "needs_reason", daysLate };
    }
    return { state: "done_on_time" };
  }
  if (g.status === "blocked" || g.status === "missed") {
    return g.lateReason ? { state: "needs_conversation", overrun: overrun(g, today) } : { state: "needs_reason", daysLate: lateBy(g, today) };
  }
  const o = overrun(g, today);
  const late = lateBy(g, today);
  if (late > 0 && !g.lateReason) return { state: "needs_reason", daysLate: late };
  if (o >= CONVERSATION_OVERRUN) return { state: "needs_conversation", overrun: o };
  // Past due with a reason, ~2x the estimate, or flagged by the owner: visible, not punished.
  if (late > 0 || o >= AT_RISK_OVERRUN || g.status === "at_risk") return { state: "at_risk", overrun: o };
  return { state: "ok" };
}

/** How many times the estimate has been used so far (calendar days vs estimate in working days * 1.4). */
function overrun(g: GoalForHealth, today: Date) {
  if (!g.startDate || !g.estimateDays) return 0;
  const elapsed = days(g.startDate, today);
  return Math.round((elapsed / (g.estimateDays * 1.4)) * 10) / 10;
}
function lateBy(g: GoalForHealth, today: Date) {
  return g.dueDate ? Math.max(0, days(g.dueDate, today)) : 0;
}
