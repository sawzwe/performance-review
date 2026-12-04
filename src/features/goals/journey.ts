/**
 * Where an employee is in the year, as five plain steps, and the one thing to do next.
 * Pure: the page only renders what this decides.
 */
export type JourneyStep = "goals" | "meet" | "review" | "wait" | "result";
export const JOURNEY: JourneyStep[] = ["goals", "meet", "review", "wait", "result"];

export type NextAction =
  | { kind: "addGoal" }
  | { kind: "fixGoal"; goalId: string; note: string | null }
  | { kind: "goalsWaiting"; count: number }
  | { kind: "fillWeights"; agreedWeight: number }
  | { kind: "logOneToOne"; daysSince: number | null }
  | { kind: "selfReview"; started: boolean }
  | { kind: "waitManager" }
  | { kind: "waitCalibration" }
  | { kind: "seeResult" }
  | { kind: "notInCycle" };

type Goal = { id: string; approval: "proposed" | "agreed" | "changes_requested"; weight: number; approvalNote: string | null };

export function journey(i: {
  cycleStatus: string;
  inCycle: boolean;
  goals: readonly Goal[];
  selfStatus: "draft" | "submitted" | null;
  hasResult: boolean;
  daysSinceOneToOne: number | null;
}): { step: JourneyStep; next: NextAction } {
  if (!i.inCycle) return { step: "goals", next: { kind: "notInCycle" } };
  if (i.cycleStatus === "published" && i.hasResult) return { step: "result", next: { kind: "seeResult" } };
  if (["calibrating", "locked", "published"].includes(i.cycleStatus)) return { step: "wait", next: { kind: "waitCalibration" } };
  // A goal your manager sent back is yours to fix first, whenever goals can still change.
  const sentBack = i.goals.find((g) => g.approval === "changes_requested");
  if (sentBack) return { step: "goals", next: { kind: "fixGoal", goalId: sentBack.id, note: sentBack.approvalNote } };
  if (i.cycleStatus === "reviewing") {
    if (i.selfStatus !== "submitted") return { step: "review", next: { kind: "selfReview", started: i.selfStatus === "draft" } };
    return { step: "wait", next: { kind: "waitManager" } };
  }
  // Goal setting and the year itself (draft / active).
  const agreed = i.goals.filter((g) => g.approval === "agreed");
  const waiting = i.goals.filter((g) => g.approval === "proposed");
  const agreedWeight = agreed.reduce((a, g) => a + g.weight, 0);
  if (i.goals.length === 0) return { step: "goals", next: { kind: "addGoal" } };
  if (waiting.length && agreedWeight < 100) return { step: "goals", next: { kind: "goalsWaiting", count: waiting.length } };
  if (agreedWeight < 100) return { step: "goals", next: { kind: "fillWeights", agreedWeight } };
  return { step: "meet", next: { kind: "logOneToOne", daysSince: i.daysSinceOneToOne } };
}
