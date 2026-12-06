import { describe, expect, it } from "vitest";
import { journey } from "../src/features/goals/journey";
import { monthStrip } from "../src/features/check-ins/cadence";
import { standouts } from "../src/features/people/standout";

const g = (approval: "proposed" | "agreed" | "changes_requested", id = "g") => ({ id, approval, approvalNote: approval === "changes_requested" ? "Make it measurable" : null });
const base = { cycleStatus: "active", inCycle: true, goals: [], selfStatus: null, hasResult: false, daysSinceOneToOne: null } as const;

describe("employee journey", () => {
  it("starts with adding goals", () => {
    expect(journey({ ...base, goals: [] })).toEqual({ step: "goals", next: { kind: "addGoal" } });
  });
  it("a goal sent back comes first", () => {
    expect(journey({ ...base, goals: [g("agreed"), g("changes_requested", "x")] }).next).toEqual({ kind: "fixGoal", goalId: "x", note: "Make it measurable" });
  });
  it("a goal sent back comes first even while reviews are open", () => {
    expect(journey({ ...base, cycleStatus: "reviewing", selfStatus: "submitted", goals: [g("changes_requested", "x")] }).next.kind).toBe("fixGoal");
  });
  it("waits for the manager while no goal is agreed yet", () => {
    expect(journey({ ...base, goals: [g("proposed"), g("proposed")] }).next).toEqual({ kind: "goalsWaiting", count: 2 });
  });
  it("once a goal is agreed, it's about meeting monthly (no weights to balance)", () => {
    expect(journey({ ...base, goals: [g("agreed"), g("proposed")], daysSinceOneToOne: 42 })).toEqual({ step: "meet", next: { kind: "logOneToOne", daysSince: 42 } });
  });
  it("self review when reviews open, then waiting", () => {
    expect(journey({ ...base, cycleStatus: "reviewing", selfStatus: "draft" }).next).toEqual({ kind: "selfReview", started: true });
    expect(journey({ ...base, cycleStatus: "reviewing", selfStatus: "submitted" }).step).toBe("wait");
  });
  it("no result before publishing, even when locked", () => {
    expect(journey({ ...base, cycleStatus: "locked", selfStatus: "submitted" }).next.kind).toBe("waitCalibration");
    expect(journey({ ...base, cycleStatus: "published", hasResult: true }).step).toBe("result");
  });
  it("people outside the cycle get no steps to do", () => {
    expect(journey({ ...base, inCycle: false }).next.kind).toBe("notInCycle");
  });
});

describe("one-to-one month strip", () => {
  const s = monthStrip({ start: "2026-01-01", end: "2026-12-31", today: "2026-12-04", dates: ["2026-03-20", "2026-05-22", "2026-11-19"] });
  it("covers every month of the cycle", () => {
    expect(s.months).toHaveLength(12);
    expect(s.months.filter((m) => m.met).map((m) => m.month)).toEqual([3, 5, 11]);
  });
  it("doesn't count the current month against you until it's over", () => {
    expect(s.due).toBe(11);
    expect(s.met).toBe(3);
  });
  it("knows the gap since the last one", () => {
    expect(s.last).toBe("2026-11-19");
    expect(s.daysSinceLast).toBe(15);
  });
});

import { goalTiming } from "../src/features/goals/timing";
import { priorityWeight } from "../src/features/goals/priority";

describe("goal priority", () => {
  it("High counts 3x Low, Medium in between; unknown counts as Medium", () => {
    expect([priorityWeight("high"), priorityWeight("medium"), priorityWeight("low"), priorityWeight(null)]).toEqual([3, 2, 1, 2]);
  });
});

describe("goal timing", () => {
  it("done goals just say when", () => {
    expect(goalTiming({ start: "2026-01-01", due: "2026-03-01", done: "2026-02-20", today: "2026-12-04" })).toEqual({ kind: "done", date: "2026-02-20" });
  });
  it("overdue counts the days", () => {
    expect(goalTiming({ start: "2026-01-01", due: "2026-12-01", done: null, today: "2026-12-04" })).toEqual({ kind: "overdue", days: 3, timeUsed: 1 });
  });
  it("in progress: days left and how much of the time has passed", () => {
    const t = goalTiming({ start: "2026-12-01", due: "2026-12-11", done: null, today: "2026-12-06" });
    expect(t).toEqual({ kind: "dueIn", days: 5, timeUsed: 0.5 });
  });
  it("no due date, no marker", () => {
    expect(goalTiming({ start: null, due: null, done: null, today: "2026-12-04" }).kind).toBe("noDue");
  });
});

describe("standouts", () => {
  const c = (code: string, manager: number | null, team: number | null = 3.5) => ({ code, manager, team, note: null, learning: [] });

  it("picks up to two strengths (4+) and two things to work on (3 or less)", () => {
    const r = standouts([c("OWN", 5), c("COL", 4, 3), c("COM", 2), c("PRB", 3), c("LRN", 4, 4.5)]);
    expect(r.strengths.map((s) => s.code)).toEqual(["OWN", "COL"]);
    expect(r.improve.map((s) => s.code)).toEqual(["COM", "PRB"]);
    expect(r.nextStep).toBe(false);
    expect(r.strengths[1].vsTeam).toBe(1);
  });

  it("when nothing is 3 or less, the lowest non-strength becomes the next step", () => {
    const r = standouts([c("OWN", 5), c("COL", 5), c("COM", 4), c("PRB", 4, 4.2), c("LRN", 5)]);
    expect(r.strengths.map((s) => s.code)).toEqual(["OWN", "COL"]);
    expect(r.improve.map((s) => s.code)).toEqual(["PRB"]);
    expect(r.nextStep).toBe(true);
  });

  it("shows nothing before the manager review is in", () => {
    const r = standouts([c("OWN", null), c("COL", null)]);
    expect(r).toEqual({ reviewed: false, strengths: [], improve: [], nextStep: false });
  });
});
