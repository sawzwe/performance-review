import { describe, expect, it } from "vitest";
import { demoStep, type DemoState } from "../src/features/demo/guide";

const base: DemoState = { status: "active", tkId: "tk", tkProposed: 0, tkAgreed: 0, withGoals: 0, included: 8, tkSelf: false, kritReviewedTk: false, missing: 8, signers: 2, signed: 0, kritSigned: false };
const at = (p: Partial<DemoState>, pending: number | null = null) => demoStep({ ...base, ...p }, pending);

describe("demo guide", () => {
  it("starts with HR creating the cycle", () => {
    expect(at({ status: null })).toMatchObject({ n: 1, who: "E002", key: "startCycle" });
    expect(at({ status: "draft" }).key).toBe("openGoals");
  });
  it("goals: Thanakorn proposes, Krit agrees, HR fills the rest and opens reviews", () => {
    expect(at({})).toMatchObject({ n: 2, who: "E011", key: "addGoal" });
    expect(at({ tkProposed: 1 })).toMatchObject({ who: "E010", key: "agreeGoal" });
    expect(at({ tkAgreed: 1, withGoals: 1 })).toMatchObject({ n: 3, key: "fillGoals" });
    expect(at({ tkAgreed: 1, withGoals: 8 }).key).toBe("startReviews");
  });
  it("reviews: self first, then Krit, then the demo fill, then fairness", () => {
    const r = { status: "reviewing" as const };
    expect(at(r)).toMatchObject({ n: 4, who: "E011", key: "selfReview" });
    expect(at({ ...r, tkSelf: true })).toMatchObject({ who: "E010", targets: ["review-tk", "submit-review-tk"] });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true }).key).toBe("fillReviews");
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, 3)).toMatchObject({ n: 6, key: "fairness", targets: ["team-decision", "manager-pending"] });
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, null).key).toBe("fairness"); // not HR: can't tell, HR's turn
    expect(at({ ...r, tkSelf: true, kritReviewedTk: true, missing: 0 }, 0)).toMatchObject({ n: 7, key: "startCalibration" });
  });
  it("calibration: Krit signs, demo signs the rest, lock, publish, results", () => {
    const c = { status: "calibrating" as const };
    expect(at(c)).toMatchObject({ who: "E010", key: "signOff" });
    expect(at({ ...c, kritSigned: true, signed: 1 }).key).toBe("signOthers");
    expect(at({ ...c, kritSigned: true, signed: 2 }).key).toBe("lock");
    expect(at({ status: "locked" }).key).toBe("publish");
    expect(at({ status: "published" })).toMatchObject({ n: 8, who: null });
  });
});
