import { describe, expect, it } from "vitest";
import { demoStep, type DemoState } from "../src/features/demo/guide";

const base: DemoState = { status: "active", tkId: "tk", tkProposed: 0, tkAgreed: 0, withGoals: 0, included: 10, noReviewer: 1, tkSelf: false, kritReviewedTk: false, missing: 10, lateOpen: true, signers: 2, signed: 0, kritSigned: false };
const at = (p: Partial<DemoState>, pending: number | null = null) => demoStep({ ...base, ...p }, pending);

describe("demo guide", () => {
  it("starts with HR creating the cycle and opening goals", () => {
    expect(at({ status: null })).toMatchObject({ n: 1, who: "E002", key: "startCycle" });
    expect(at({ status: "draft" })).toMatchObject({ n: 2, key: "openGoals" });
  });
  it("goals: Tom proposes, Daniel agrees, skip the others, HR fixes Nora's reviewer, opens reviews", () => {
    expect(at({})).toMatchObject({ n: 3, who: "E011", key: "addGoal" });
    expect(at({ tkProposed: 1 })).toMatchObject({ n: 4, who: "E010", key: "agreeGoal" });
    expect(at({ tkAgreed: 1, withGoals: 1 })).toMatchObject({ n: 5, who: null, key: "fillGoals", skip: "goals" });
    expect(at({ tkAgreed: 1, withGoals: 10 })).toMatchObject({ n: 5, who: "E002", key: "assignReviewer", targets: ["assign-reviewer"] });
    expect(at({ tkAgreed: 1, withGoals: 10, noReviewer: 0 })).toMatchObject({ n: 6, key: "startReviews" });
    expect(at({ tkAgreed: 1, withGoals: 10, noReviewer: 0 }).skip).toBeUndefined();
  });
  it("reviews: Tom, Daniel, skip the others, HR closes the late one, then fairness", () => {
    const r = { status: "reviewing" as const, noReviewer: 0 };
    expect(at(r)).toMatchObject({ n: 7, who: "E011", key: "selfReview" });
    expect(at({ ...r, tkSelf: true })).toMatchObject({ n: 8, who: "E010", targets: ["review-tk", "submit-review-tk"] });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true })).toMatchObject({ key: "fillReviews", skip: "reviews" });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 1 })).toMatchObject({ n: 9, who: "E002", key: "closeLate" });
    const done = { ...r, tkSelf: true, kritReviewedTk: true, missing: 0, lateOpen: false };
    expect(at(done, 3)).toMatchObject({ n: 10, key: "fairness" });
    expect(at(done, null).key).toBe("fairness"); // not HR: can't tell, HR's turn
    expect(at(done, 0)).toMatchObject({ n: 11, key: "startCalibration" });
  });
  it("calibration: Daniel signs, skip the other manager, lock, publish, results", () => {
    const c = { status: "calibrating" as const };
    expect(at(c)).toMatchObject({ n: 12, who: "E010", key: "signOff" });
    expect(at({ ...c, kritSigned: true, signed: 1 })).toMatchObject({ key: "signOthers", skip: "signoffs" });
    expect(at({ ...c, kritSigned: true, signed: 2 })).toMatchObject({ n: 13, key: "lock" });
    expect(at({ status: "locked" })).toMatchObject({ n: 14, key: "publish" });
    expect(at({ status: "published" })).toMatchObject({ n: 15, who: null });
  });
});
