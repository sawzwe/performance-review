import { describe, expect, it } from "vitest";
import { buildReport } from "../src/features/reviews/report";

const comps = [
  { id: "1", code: "OWN" },
  { id: "2", code: "COL" },
  { id: "3", code: "COM" },
];
const m = (o: Record<string, number>) => new Map(Object.entries(o));

describe("review report", () => {
  it("lists the manager's top scores as strengths and lowest as development areas", () => {
    const r = buildReport({ competencies: comps, self: m({}), manager: m({ "1": 5, "2": 4, "3": 2 }), team: m({}), goals: [] });
    expect(r.lines).toContainEqual({ key: "strengths", values: { list: "OWN,COL" } });
    expect(r.lines).toContainEqual({ key: "develop", values: { list: "COM" } });
  });

  it("flags a 2-point gap between self and manager in either direction", () => {
    const r = buildReport({ competencies: comps, self: m({ "1": 5, "3": 1 }), manager: m({ "1": 3, "3": 3 }), team: m({}), goals: [] });
    expect(r.lines).toContainEqual({ key: "selfHigher", values: { code: "OWN", self: 5, manager: 3 } });
    expect(r.lines).toContainEqual({ key: "selfLower", values: { code: "COM", self: 1, manager: 3 } });
  });

  it("compares with the department average only when the gap is a full point", () => {
    const r = buildReport({ competencies: comps, self: m({}), manager: m({ "1": 4, "2": 3 }), team: m({ "1": 2.9, "2": 3.4 }), goals: [] });
    expect(r.lines).toContainEqual({ key: "aboveTeam", values: { code: "OWN", diff: 1.1 } });
    expect(r.lines.find((l) => l.key === "belowTeam")).toBeUndefined();
  });

  it("calls out a high goal score on a goal that wasn't delivered", () => {
    const r = buildReport({ competencies: comps, self: m({}), manager: m({ "1": 3 }), team: m({}), goals: [{ id: "g", title: "Launch", status: "missed", selfScore: 5, managerScore: 5 }] });
    expect(r.lines).toContainEqual({ key: "goalHighNotDone", values: { title: "Launch", score: 5 } });
  });

  it("says so when there is no manager review yet", () => {
    const r = buildReport({ competencies: comps, self: m({ "1": 4 }), manager: m({}), team: m({}), goals: [] });
    expect(r.lines).toEqual([{ key: "noManagerReview" }]);
    expect(r.axes[0]).toEqual({ code: "OWN", self: 4, manager: null, team: null });
  });
});
