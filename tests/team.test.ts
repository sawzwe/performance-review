import { describe, expect, it } from "vitest";
import { groupDecisions, ratingChange, teamRead } from "../src/features/fairness/team";

const m = (employeeId: string, reviewerId: string | null, secondaryReviewerId: string | null = null, inPlay = true) => ({ employeeId, reviewerId, secondaryReviewerId, inPlay });

describe("fairness decisions per manager", () => {
  it("groups followers and exceptions under the flagged manager", () => {
    const g = groupDecisions([m("a", "K"), m("b", "K"), m("c", "P", "K"), m("d", "K", "P"), m("e", "P"), m("f", "K", null, false)], new Set(["K"]));
    expect(g.teams.get("K")).toEqual({ followers: ["a", "b"], exceptions: ["c", "d"] });
    expect(g.others).toEqual(["e"]);
  });
  it("an exception sits under their current manager when both are flagged", () => {
    const g = groupDecisions([m("c", "P", "K")], new Set(["K", "P"]));
    expect(g.teams.get("P")!.exceptions).toEqual(["c"]);
    expect(g.teams.has("K")).toBe(false); // nobody left under K
  });
  it("reads strict vs weaker team from goals done, not from the manager's scores", () => {
    const company = { done: 70, total: 100 };
    expect(teamRead(-0.7, { done: 13, total: 20 }, company)).toEqual({ dir: "low", goals: "similar" }); // 65% vs 70%
    expect(teamRead(-0.7, { done: 8, total: 20 }, company)).toEqual({ dir: "low", goals: "fewer" }); // 40%
    expect(teamRead(0.9, { done: 7, total: 20 }, company)).toEqual({ dir: "high", goals: "fewer" }); // 35%: generous
    expect(teamRead(0.6, { done: 19, total: 20 }, company)).toEqual({ dir: "high", goals: "more" }); // 95%: may be earned
    expect(teamRead(-0.7, { done: 0, total: 0 }, company)).toBeNull();
  });
  it("only flags a rating change when the rating word moves", () => {
    expect(ratingChange(3.46, 3.8)).toEqual({ from: 3, to: 4 });
    expect(ratingChange(3.6, 3.75)).toBeNull();
    expect(ratingChange(null, 3)).toBeNull();
  });
});
