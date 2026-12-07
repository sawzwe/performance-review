/**
 * The in-app demo guide: from where the story stands, the one next thing to do, who does
 * it, where, and which button. Pure, so it is unit tested. Steps match the README guide.
 */

export type DemoState = {
  status: "draft" | "active" | "reviewing" | "calibrating" | "locked" | "closed" | "published" | null;
  tkId: string | null;
  tkProposed: number;
  tkAgreed: number;
  withGoals: number;
  included: number;
  tkSelf: boolean;
  kritReviewedTk: boolean;
  missing: number;
  signers: number;
  signed: number;
  kritSigned: boolean;
};

/** Demo personas: Nattaya (HR), Krit (manager), Thanakorn (employee). */
export type Who = "E002" | "E010" | "E011" | null;

export type GuideStep = {
  /** README step, 1 to 8. */
  n: number;
  key: string;
  who: Who;
  href: string;
  /** data-demo markers of the buttons to highlight. */
  targets: string[];
};

/** `pending`: score changes waiting for HR (only known when HR is signed in). */
export function demoStep(s: DemoState, pending: number | null): GuideStep {
  const step = (n: number, key: string, who: Who, href: string, targets: string[]): GuideStep => ({ n, key, who, href, targets });
  switch (s.status) {
    case null:
      return step(1, "startCycle", "E002", "/hr", ["start-cycle", "create-cycle"]);
    case "draft":
      return step(1, "openGoals", "E002", "/hr/reviews", ["open-goals"]);
    case "active":
      if (s.tkAgreed === 0 && s.tkProposed === 0) return step(2, "addGoal", "E011", "/me", ["add-goal"]);
      if (s.tkProposed > 0) return step(2, "agreeGoal", "E010", "/team", ["agree-goal"]);
      if (s.withGoals < s.included) return step(3, "fillGoals", "E002", "/hr/reviews", ["demo-goals"]);
      return step(3, "startReviews", "E002", "/hr/reviews", ["start-reviews"]);
    case "reviewing":
      if (!s.tkSelf) return step(4, "selfReview", "E011", "/me", ["self-review", "submit-self", "peer-review", "upward"]);
      if (!s.kritReviewedTk) return step(4, "managerReview", "E010", "/team", [`review-${s.tkId}`, `submit-review-${s.tkId}`]);
      if (s.missing > 0) return step(5, "fillReviews", "E002", "/hr/reviews", ["demo-reviews"]);
      if (pending === null || pending > 0) return step(6, "fairness", "E002", "/hr/fairness", ["team-decision", "manager-pending"]);
      return step(7, "startCalibration", "E002", "/hr/calibration", ["start-calibration"]);
    case "calibrating":
      if (!s.kritSigned) return step(7, "signOff", "E010", "/team/calibration", ["sign-off"]);
      if (s.signed < s.signers) return step(7, "signOthers", "E002", "/hr/calibration", ["demo-signoff"]);
      return step(7, "lock", "E002", "/hr/calibration", ["lock"]);
    case "locked":
      return step(7, "publish", "E002", "/hr/calibration", ["publish"]);
    default:
      return step(8, "results", null, "/me", []);
  }
}
