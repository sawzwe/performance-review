import { describe, expect, it } from "vitest";
import { demoStep, type DemoState } from "../src/features/demo/guide";

const base: DemoState = { status: "active", tkId: "tk", tkProposed: 0, tkAgreed: 0, withGoals: 0, included: 8, tkSelf: false, kritReviewedTk: false, missing: 8, signers: 2, signed: 0, kritSigned: false };
const at = (p: Partial<DemoState>, pending: number | null = null) => demoStep({ ...base, ...p }, pending);

describe("demo guide", () => {
  it("starts with HR creating the cycle and opening goals", () => {
    expect(at({ status: null })).toMatchObject({ n: 1, who: "E002", key: "startCycle" });
    expect(at({ status: "draft" })).toMatchObject({ n: 2, key: "openGoals" });
  });
  it("goals: Tom proposes, Daniel agrees, skip the others, HR opens reviews", () => {
    expect(at({})).toMatchObject({ n: 3, who: "E011", key: "addGoal" });
    expect(at({ tkProposed: 1 })).toMatchObject({ n: 4, who: "E010", key: "agreeGoal" });
    expect(at({ tkAgreed: 1, withGoals: 1 })).toMatchObject({ n: 5, who: null, key: "fillGoals", skip: "goals" });
    expect(at({ tkAgreed: 1, withGoals: 8 })).toMatchObject({ n: 5, who: "E002", key: "startReviews" });
    expect(at({ tkAgreed: 1, withGoals: 8 }).skip).toBeUndefined();
  });
  it("reviews: Tom, then Daniel, skip the others, then fairness", () => {
    const r = { status: "reviewing" as const };
    expect(at(r)).toMatchObject({ n: 6, who: "E011", key: "selfReview" });
    expect(at({ ...r, tkSelf: true })).toMatchObject({ n: 7, who: "E010", targets: ["review-tk", "submit-review-tk"] });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true })).toMatchObject({ key: "fillReviews", skip: "reviews" });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, 3)).toMatchObject({ n: 8, key: "fairness", targets: ["team-decision", "manager-pending"] });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, null).key).toBe("fairness"); // not HR: can't tell, HR's turn
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, 0)).toMatchObject({ n: 9, key: "startCalibration" });
  });
  it("calibration: Daniel signs, skip the other manager, lock, publish, results", () => {
    const c = { status: "calibrating" as const };
    expect(at(c)).toMatchObject({ n: 10, who: "E010", key: "signOff" });
    expect(at({ ...c, kritSigned: true, signed: 1 })).toMatchObject({ key: "signOthers", skip: "signoffs" });
    expect(at({ ...c, kritSigned: true, signed: 2 })).toMatchObject({ n: 11, key: "lock" });
    expect(at({ status: "locked" })).toMatchObject({ n: 12, key: "publish" });
    expect(at({ status: "published" })).toMatchObject({ n: 13, who: null });
  });
});
