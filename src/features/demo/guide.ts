/**
 * The in-app demo guide: from where the story stands, the one next thing to do, who does
 * it, where, and which button. Pure, so it is unit tested. The README guide groups these
 * small steps into 8 chapters.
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

/** Demo personas: Hannah (HR), Daniel (manager), Tom (employee). */
export type Who = "E002" | "E010" | "E011" | null;

/** Work done for the people you don't play, from the guide's "Skip ahead" button. */
export type Skip = "goals" | "reviews" | "signoffs";

export type GuideStep = {
  /** Step number, 1 to TOTAL. A skip shares its number with the HR step after it. */
  n: number;
  key: string;
  who: Who;
  href: string;
  /** data-demo markers of the buttons to highlight. */
  targets: string[];
  /** Set when the next thing is other people's work: the guide offers "Skip ahead". */
  skip?: Skip;
};

export const TOTAL = 13;

/**
 * The story follows each person's real journey: HR opens the year, Tom (employee) sets a
 * goal, Daniel (manager) agrees it, and so on. Whenever the next thing is the other people's
 * work (7 colleagues' goals, their reviews, the other manager's sign-off), the guide offers
 * "Skip ahead" instead of making you play them. `pending`: score changes waiting for HR
 * (only known when HR is signed in).
 */
export function demoStep(s: DemoState, pending: number | null): GuideStep {
  const step = (n: number, key: string, who: Who, href: string, targets: string[], skip?: Skip): GuideStep => ({ n, key, who, href, targets, ...(skip ? { skip } : {}) });
  switch (s.status) {
    case null:
      return step(1, "startCycle", "E002", "/hr", ["start-cycle", "create-cycle"]);
    case "draft":
      return step(2, "openGoals", "E002", "/hr/reviews", ["open-goals"]);
    case "active":
      if (s.tkAgreed === 0 && s.tkProposed === 0) return step(3, "addGoal", "E011", "/me", ["add-goal"]);
      if (s.tkProposed > 0) return step(4, "agreeGoal", "E010", "/team", ["agree-goal"]);
      if (s.withGoals < s.included) return step(5, "fillGoals", null, "/hr/reviews", [], "goals");
      return step(5, "startReviews", "E002", "/hr/reviews", ["start-reviews"]);
    case "reviewing":
      if (!s.tkSelf) return step(6, "selfReview", "E011", "/me", ["self-review", "submit-self", "peer-review", "upward"]);
      if (!s.kritReviewedTk) return step(7, "managerReview", "E010", "/team", [`review-${s.tkId}`, `submit-review-${s.tkId}`]);
      if (s.missing > 0) return step(8, "fillReviews", null, "/hr/fairness", [], "reviews");
      if (pending === null || pending > 0) return step(8, "fairness", "E002", "/hr/fairness", ["team-decision", "manager-pending"]);
      return step(9, "startCalibration", "E002", "/hr/calibration", ["start-calibration"]);
    case "calibrating":
      if (!s.kritSigned) return step(10, "signOff", "E010", "/team/calibration", ["sign-off"]);
      if (s.signed < s.signers) return step(11, "signOthers", null, "/hr/calibration", [], "signoffs");
      return step(11, "lock", "E002", "/hr/calibration", ["lock"]);
    case "locked":
      return step(12, "publish", "E002", "/hr/calibration", ["publish"]);
    default:
      return step(13, "results", null, "/me", []);
  }
}
