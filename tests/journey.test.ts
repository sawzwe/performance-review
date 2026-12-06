import { describe, expect, it } from "vitest";
import { journey } from "../src/features/goals/journey";
import { monthStrip } from "../src/features/check-ins/cadence";
import { standouts } from "../src/features/people/standout";
import { compareRows, perception } from "../src/features/reviews/compare";
import { heatmap, participation } from "../src/features/cycles/insights";
import { nextForHr, nextForManager } from "../src/features/cycles/next";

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
  const c = (code: string, manager: number | null, team: number | null = 3.5) => ({ code, manager, team, note: null });

  it("strengths are 4+; to work on is below the threshold HR set", () => {
    const r = standouts([c("OWN", 5), c("COL", 4, 3), c("COM", 2), c("PRB", 3), c("LRN", 4, 4.5)], 3.5);
    expect(r.strengths.map((s) => s.code)).toEqual(["OWN", "COL", "LRN"]);
    expect(r.improve.map((s) => s.code)).toEqual(["COM", "PRB"]);
    expect(r.strengths[1].vsTeam).toBe(1);
  });

  it("a lower threshold shows fewer things to work on", () => {
    const r = standouts([c("COM", 2), c("PRB", 3)], 2.5);
    expect(r.improve.map((s) => s.code)).toEqual(["COM"]);
  });

  it("nothing below the threshold means nothing to work on", () => {
    expect(standouts([c("OWN", 4), c("COL", 5)], 3.5).improve).toEqual([]);
  });

  it("shows nothing before the manager review is in", () => {
    expect(standouts([c("OWN", null), c("COL", null)], 3.5)).toEqual({ reviewed: false, strengths: [], improve: [] });
  });
});

describe("scores comparison", () => {
  const a = (code: string, source: "self" | "manager" | "peer", score: number, name = source) => ({ code, source, score, name });

  it("averages peers, then averages the sources that answered", () => {
    const [row] = compareRows(["COM"], [a("COM", "self", 3), a("COM", "manager", 4), a("COM", "peer", 4), a("COM", "peer", 5)]);
    expect(row.peer).toBe(4.5);
    expect(row.peers).toBe(2);
    expect(row.average).toBe(3.83);
  });

  it("a missing source is left out, never counted as 0", () => {
    const [row] = compareRows(["COM"], [a("COM", "manager", 4)]);
    expect(row.self).toBeNull();
    expect(row.average).toBe(4);
  });

  it("calls out someone who rates themself lower than others do", () => {
    const rows = compareRows(["OWN", "COM"], [a("OWN", "self", 3), a("OWN", "manager", 4), a("OWN", "peer", 4), a("COM", "self", 3.5), a("COM", "manager", 4), a("COM", "peer", 4)]);
    expect(perception(rows)?.kind).toBe("lower");
  });

  it("small differences count as a match; no self review means nothing to say", () => {
    expect(perception(compareRows(["OWN"], [a("OWN", "self", 4), a("OWN", "manager", 4), a("OWN", "peer", 4.2)]))?.kind).toBe("match");
    expect(perception(compareRows(["OWN"], [a("OWN", "manager", 4)]))).toBeNull();
  });
});

describe("cycle insights", () => {
  const parts = [
    { employeeId: "a", reviewerId: "m", excluded: false },
    { employeeId: "b", reviewerId: "m", excluded: false },
    { employeeId: "x", reviewerId: "m", excluded: true },
  ];
  const pairs = [{ employeeId: "a", peerId: "b" }, { employeeId: "b", peerId: "a" }, { employeeId: "x", peerId: "a" }];
  const rv = (employeeId: string, reviewerId: string, kind: "self" | "manager" | "peer", scores: number[], status = "submitted") => ({ employeeId, reviewerId, kind, status, scores });

  it("counts what each reviewer owes and has sent; excluded people owe and are owed nothing", () => {
    const p = participation(parts, pairs, [rv("a", "a", "self", [3]), rv("a", "m", "manager", [4]), rv("b", "a", "peer", [4])]);
    const a = p.rows.find((r) => r.id === "a")!;
    expect(a.self).toEqual({ done: 1, total: 1 });
    expect(a.peer).toEqual({ done: 1, total: 1 }); // x is excluded, so a doesn't owe x
    expect(a.pct).toBe(100);
    const m = p.rows.find((r) => r.id === "m")!;
    expect(m.self).toBeNull(); // m isn't in the cycle themself
    expect(m.manager).toEqual({ done: 1, total: 2 });
    expect(p.totals.total).toBe(6);
    expect(p.totals.done).toBe(3);
  });

  it("counts the manager review (upward) only for people in the cycle", () => {
    const p = participation(parts, pairs, [], [{ reviewerId: "a", done: true }, { reviewerId: "b", done: false }, { reviewerId: "x", done: false }]);
    expect(p.rows.find((r) => r.id === "a")!.upward).toEqual({ done: 1, total: 1 });
    expect(p.rows.find((r) => r.id === "b")!.upward).toEqual({ done: 0, total: 1 });
    expect(p.rows.find((r) => r.id === "x")?.upward ?? null).toBeNull(); // excluded: owes nothing
    expect(p.totals.upward).toEqual({ done: 1, total: 2 });
  });

  it("heatmap averages each source; missing stays empty", () => {
    const h = heatmap(parts, [rv("a", "a", "self", [5, 5]), rv("a", "m", "manager", [3, 4]), rv("a", "b", "peer", [4, 4]), rv("b", "m", "manager", [2, 2], "draft")]);
    const a = h.find((r) => r.id === "a")!;
    expect(a).toMatchObject({ self: 5, manager: 3.5, peer: 4, peers: 1, total: 4.17 });
    const b = h.find((r) => r.id === "b")!;
    expect(b.manager).toBeNull();
    expect(b.total).toBeNull();
    expect(h.find((r) => r.id === "x")).toBeUndefined();
  });
});

describe("next step in the cycle", () => {
  const hr = (o: Partial<Parameters<typeof nextForHr>[0]>) => nextForHr({ status: "reviewing", missing: 0, pending: 0, signed: 0, signers: 5, ...o });

  it("HR: collect, then decide, then calibrate, lock and publish", () => {
    expect(hr({ missing: 2, pending: 15 }).key).toBe("collect");
    expect(hr({ pending: 15 }).key).toBe("decide");
    expect(hr({}).key).toBe("startCalibration");
    expect(hr({ status: "calibrating", signed: 3 })).toMatchObject({ key: "waitSignOff", values: { n: 2 } });
    expect(hr({ status: "calibrating", signed: 5 }).key).toBe("lock");
    expect(hr({ status: "locked" }).key).toBe("publish");
    expect(hr({ status: "published" })).toMatchObject({ key: "published", href: "/hr/cycles/new" });
    expect(hr({ status: "draft" }).key).toBe("openGoals");
    expect(hr({ status: "active" }).key).toBe("startReviews");
  });

  it("manager: write reviews, then sign off, then wait for HR", () => {
    const m = (o: Partial<Parameters<typeof nextForManager>[0]>) => nextForManager({ status: "reviewing", myLeft: 0, iSigned: false, goalsToAgree: 0, ...o });
    expect(m({ myLeft: 3 }).key).toBe("write");
    expect(m({}).key).toBe("waitCalibration");
    expect(m({ status: "calibrating" }).key).toBe("signOff");
    expect(m({ status: "calibrating", iSigned: true }).key).toBe("waitPublish");
  });
});
