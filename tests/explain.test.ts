import { describe, expect, it } from "vitest";
import { explainEmployee, explainReviewer } from "../src/features/fairness/explain";
import type { EmployeeResult, ReviewerStats } from "../src/features/fairness/engine";

const reviewer = (over: Partial<ReviewerStats> = {}): ReviewerStats => ({ reviewerId: "r", n: 8, mean: 2.8, sd: 0.5, bias: -0.7, shrink: 0.8, correction: -0.56, flags: ["harsh"], explanation: "", ...over });
const employee = (over: Partial<EmployeeResult> = {}): EmployeeResult => ({
  employeeId: "e", status: "pending_decision", rankable: true, reason: null, goalScore: 3, competencyScore: 3, rawScore: 3, suggestedScore: 3.56, finalScore: 3.56, rating: 4,
  needsDecision: true, decision: null, rank: 1, tied: false, percentile: 100, explanation: [], evidenceFlag: null,
  evidence: { goalsTotal: 3, goalsDone: 2, goalsLateWithReason: 0, goalsBlocked: 0, stretch: 0, crossTeam: 0 }, ...over,
});

describe("explanations", () => {
  it("names the manager whose pattern moves the score, with the right direction", () => {
    const lines = explainEmployee(employee(), { goalWeight: 0.7, reviewers: [{ stats: reviewer(), name: "Daniel" }], transfer: null });
    expect(lines.map((l) => l.key)).toEqual(["employee.formula", "employee.reviewerLow", "employee.pending"]);
    expect(lines[1].values).toMatchObject({ name: "Daniel", bias: "0.70", correction: "0.56" });
  });

  it("explains a transfer split by months", () => {
    const lines = explainEmployee(employee(), { goalWeight: 0.7, reviewers: [], transfer: { months: 7, previousMissing: false } });
    expect(lines.find((l) => l.key === "employee.transfer")?.values).toEqual({ current: 5, previous: 7 });
  });

  it("says why there is no score instead of showing numbers", () => {
    expect(explainEmployee(employee({ status: "needs_reviewer" }), { goalWeight: 0.7, reviewers: [], transfer: null })).toEqual([{ key: "employee.needsReviewer" }]);
  });

  it("never corrects a small team and says so", () => {
    const keys = explainReviewer(reviewer({ flags: ["small_team"], n: 2, correction: 0 }), 3.4).map((l) => l.key);
    expect(keys).toEqual(["reviewer.average", "reviewer.smallTeam"]);
  });
});
