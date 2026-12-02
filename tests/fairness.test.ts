import { describe, expect, it } from "vitest";
import {
  computeFairness,
  ratingFor,
  scoreReview,
  type GoalInput,
  type ParticipantInput,
  type ReviewInput,
} from "../src/features/fairness/engine";

const cycle = { goalWeight: 0.7, competencyWeight: 0.3 };

function person(id: string, reviewer: string | null, extra: Partial<ParticipantInput> = {}): ParticipantInput {
  return {
    employeeId: id,
    reviewerId: reviewer,
    reviewerActive: true,
    secondaryReviewerId: null,
    secondaryMonths: 0,
    excluded: false,
    rankable: true,
    reason: null,
    ...extra,
  };
}
function goal(id: string, emp: string, weight = 100, extra: Partial<GoalInput> = {}): GoalInput {
  return { id, employeeId: emp, weight, status: "done", isStretch: false, crossTeam: false, lateReason: null, ...extra };
}
/** A submitted review where every goal and competency gets the same score. */
function review(emp: string, reviewer: string, score: number, goalIds = [`g-${emp}`]): ReviewInput {
  return {
    employeeId: emp,
    reviewerId: reviewer,
    status: "submitted",
    scores: [
      ...goalIds.map((g) => ({ itemType: "goal" as const, itemId: g, score })),
      { itemType: "competency", itemId: "c1", score },
      { itemType: "competency", itemId: "c2", score },
    ],
  };
}

/** Three teams of 5. Lenient manager L adds +1, harsh manager H subtracts 1, fair manager F is neutral. */
function threeTeams() {
  const truth = [4, 3.5, 3, 3, 2.5];
  const participants: ParticipantInput[] = [];
  const goals: GoalInput[] = [];
  const reviews: ReviewInput[] = [];
  for (const [mgr, shift] of [["L", 1], ["H", -1], ["F", 0]] as const) {
    truth.forEach((t, i) => {
      const id = `${mgr}${i}`;
      participants.push(person(id, mgr));
      goals.push(goal(`g-${id}`, id));
      reviews.push(review(id, mgr, Math.min(5, Math.max(1, t + shift))));
    });
  }
  return { participants, goals, reviews };
}

describe("scoreReview", () => {
  it("weights goals by their weight and blends 70/30 with competencies", () => {
    const weights = new Map([["g1", 60], ["g2", 40]]);
    const r: ReviewInput = {
      employeeId: "e",
      reviewerId: "m",
      status: "submitted",
      scores: [
        { itemType: "goal", itemId: "g1", score: 5 },
        { itemType: "goal", itemId: "g2", score: 2.5 },
        { itemType: "competency", itemId: "c1", score: 3 },
        { itemType: "competency", itemId: "c2", score: 4 },
      ],
    };
    const s = scoreReview(r, weights, cycle);
    expect(s.goal).toBeCloseTo(4); // 5*0.6 + 2.5*0.4
    expect(s.competency).toBeCloseTo(3.5);
    expect(s.total).toBeCloseTo(4 * 0.7 + 3.5 * 0.3);
  });
});

describe("ratingFor", () => {
  it("maps scores to 1-5 bands", () => {
    expect(ratingFor(4.5)).toBe(5);
    expect(ratingFor(4.49)).toBe(4);
    expect(ratingFor(2.5)).toBe(3);
    expect(ratingFor(1.2)).toBe(1);
  });
});

describe("computeFairness", () => {
  it("flags lenient and harsh managers but not the fair one", () => {
    const { participants, goals, reviews } = threeTeams();
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const flags = Object.fromEntries(out.reviewers.map((r) => [r.reviewerId, r.flags]));
    expect(flags.L).toContain("lenient");
    expect(flags.H).toContain("harsh");
    expect(flags.F).toEqual([]);
  });

  it("suggests scores that bring equally strong people from different teams closer together", () => {
    const { participants, goals, reviews } = threeTeams();
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const byId = Object.fromEntries(out.employees.map((e) => [e.employeeId, e]));
    // L0, H0 and F0 have the same true performance (4.0).
    const rawGap = byId.L0.rawScore! - byId.H0.rawScore!;
    const suggestedGap = byId.L0.suggestedScore! - byId.H0.suggestedScore!;
    expect(rawGap).toBeCloseTo(2);
    expect(suggestedGap).toBeLessThan(rawGap / 2);
    // The fair manager's people are untouched.
    expect(byId.F0.suggestedScore).toBe(byId.F0.rawScore);
    expect(byId.F0.status).toBe("ready");
    expect(byId.L0.status).toBe("pending_decision");
  });

  it("does not correct a small team, and says why", () => {
    const participants = [person("a", "S"), person("b", "S"), ...threeTeams().participants];
    const goals = [goal("g-a", "a"), goal("g-b", "b"), ...threeTeams().goals];
    const reviews = [review("a", "S", 5), review("b", "S", 5), ...threeTeams().reviews];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const s = out.reviewers.find((r) => r.reviewerId === "S")!;
    expect(s.flags).toEqual(["small_team"]);
    expect(s.correction).toBe(0);
    expect(s.explanation).toMatch(/too few/);
  });

  it("flags a manager who rates everyone the same", () => {
    const participants = ["a", "b", "c", "d"].map((id) => person(id, "Same"));
    const goals = participants.map((p) => goal(`g-${p.employeeId}`, p.employeeId));
    const reviews = participants.map((p) => review(p.employeeId, "Same", 5));
    const base = threeTeams();
    const out = computeFairness(cycle, [...participants, ...base.participants], [...goals, ...base.goals], [...reviews, ...base.reviews], []);
    expect(out.reviewers.find((r) => r.reviewerId === "Same")!.flags).toContain("low_spread");
  });

  it("handles the messy cases without counting anyone as zero", () => {
    const base = threeTeams();
    const participants = [
      ...base.participants,
      person("left", "F", { excluded: true, rankable: false, reason: "Left the company" }),
      person("orphan", null, { reason: "Manager left" }),
      person("late", "F"), // no review submitted
      person("newbie", "F", { rankable: false, reason: "Joined recently" }),
    ];
    const goals = [...base.goals, goal("g-newbie", "newbie")];
    const reviews = [...base.reviews, review("newbie", "F", 5)];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const byId = Object.fromEntries(out.employees.map((e) => [e.employeeId, e]));

    expect(byId.left.status).toBe("excluded");
    expect(byId.orphan.status).toBe("needs_reviewer");
    expect(byId.late.status).toBe("missing_review");
    expect(byId.late.finalScore).toBeNull(); // not zero
    expect(byId.newbie.finalScore).not.toBeNull(); // reviewed...
    expect(byId.newbie.rank).toBeNull(); // ...but not ranked
    expect(out.blockers).toMatchObject({ missingReviews: 1, needsReviewer: 1 });
    // The new joiner's perfect score must not appear in the high performers.
    expect(out.high.map((e) => e.employeeId)).not.toContain("newbie");
  });

  it("blends a transfer by months and still corrects each reviewer separately", () => {
    const base = threeTeams();
    const participants = [...base.participants, person("t", "F", { secondaryReviewerId: "H", secondaryMonths: 6 })];
    const goals = [...base.goals, goal("g-t", "t")];
    const reviews = [...base.reviews, review("t", "F", 4), review("t", "H", 3)];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const t = out.employees.find((e) => e.employeeId === "t")!;
    expect(t.rawScore).toBeCloseTo(3.5); // 4*6/12 + 3*6/12
    expect(t.suggestedScore!).toBeGreaterThan(t.rawScore!); // the harsh half gets lifted
    expect(t.explanation.join(" ")).toMatch(/Transfer/);
  });

  it("uses the HR decision as the final score", () => {
    const { participants, goals, reviews } = threeTeams();
    const out = computeFairness(cycle, participants, goals, reviews, [
      { employeeId: "L0", finalScore: 4.8, decision: "keep_raw", reason: "Team genuinely outperformed" },
    ]);
    const l0 = out.employees.find((e) => e.employeeId === "L0")!;
    expect(l0.finalScore).toBe(4.8);
    expect(l0.status).toBe("ready");
    expect(l0.explanation.join(" ")).toMatch(/genuinely outperformed/);
  });

  it("gives tied scores the same rank", () => {
    const participants = ["a", "b", "c", "d", "e"].map((id) => person(id, "F"));
    const goals = participants.map((p) => goal(`g-${p.employeeId}`, p.employeeId));
    const reviews = [review("a", "F", 4), review("b", "F", 4), review("c", "F", 3), review("d", "F", 2), review("e", "F", 3)];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const byId = Object.fromEntries(out.employees.map((e) => [e.employeeId, e]));
    expect(byId.a.rank).toBe(1);
    expect(byId.b.rank).toBe(1);
    expect(byId.a.tied).toBe(true);
    expect(byId.c.rank).toBe(3);
  });

  it("only counts submitted reviews", () => {
    const participants = [person("a", "F")];
    const goals = [goal("g-a", "a")];
    const reviews = [{ ...review("a", "F", 5), status: "draft" as const }];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    expect(out.employees[0].status).toBe("missing_review");
  });
});

describe("evidence check", () => {
  it("flags a top goal rating when most goals were not done", () => {
    const base = threeTeams();
    const participants = [...base.participants, person("x", "F")];
    const goals = [...base.goals, goal("gx1", "x", 50, { status: "missed" }), goal("gx2", "x", 50, { status: "on_track" })];
    const reviews = [...base.reviews, review("x", "F", 5, ["gx1", "gx2"])];
    const out = computeFairness(cycle, participants, goals, reviews, []);
    const x = out.employees.find((e) => e.employeeId === "x")!;
    expect(x.evidenceFlag).toBe("rating_above_evidence");
  });
});
