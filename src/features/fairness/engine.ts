/**
 * Fairness engine: pure functions, no database or framework code, so it is easy to test
 * and to explain. Everything it outputs carries a human-readable "why".
 *
 * Principle: the system flags, humans decide. It never changes a score on its own; it
 * suggests an adjusted score for people rated by an outlier manager, and HR records a decision.
 */

export type ItemType = "goal" | "competency";

export interface CycleInput {
  goalWeight: number; // e.g. 0.7
  competencyWeight: number; // e.g. 0.3
}

export interface ParticipantInput {
  employeeId: string;
  reviewerId: string | null;
  reviewerActive: boolean;
  secondaryReviewerId: string | null;
  secondaryMonths: number; // months (of 12) under the secondary reviewer
  excluded: boolean;
  rankable: boolean;
  reason: string | null;
}

export interface GoalInput {
  id: string;
  employeeId: string;
  weight: number;
  status: string;
  isStretch: boolean;
  crossTeam: boolean;
  lateReason: string | null;
}

export interface ReviewInput {
  employeeId: string;
  reviewerId: string;
  status: "draft" | "submitted";
  scores: { itemType: ItemType; itemId: string; score: number }[];
}

export interface AdjustmentInput {
  employeeId: string;
  finalScore: number;
  decision: "accept_suggested" | "keep_raw" | "override";
  reason: string;
}

export interface EngineOptions {
  /** Manager mean must differ from the org mean by more than this to be flagged. */
  biasThreshold: number;
  /** Minimum number of reviews before a manager can be flagged (small teams are noisy). */
  minTeamSize: number;
  /** Shrinkage constant k in n / (n + k): smaller teams get smaller corrections. */
  shrinkK: number;
  /** Ratings spread below this (with enough reviews) means "rates everyone the same". */
  lowSpread: number;
  /** Ignore suggested changes smaller than this. */
  minChange: number;
}

/** A goal rating that does not match what actually happened to the goals. */
export type EvidenceFlag = "rating_above_evidence" | "rating_below_evidence";

export const DEFAULT_OPTIONS: EngineOptions = {
  biasThreshold: 0.5,
  minTeamSize: 4,
  shrinkK: 2,
  lowSpread: 0.3,
  minChange: 0.1,
};

export type ReviewerFlag = "lenient" | "harsh" | "low_spread" | "small_team";

export interface ReviewerStats {
  reviewerId: string;
  n: number;
  mean: number;
  sd: number;
  bias: number; // mean - org mean
  shrink: number; // n / (n + k)
  correction: number; // amount subtracted from this reviewer's scores
  flags: ReviewerFlag[];
  explanation: string;
}

export type ParticipantStatus =
  | "excluded"
  | "needs_reviewer"
  | "missing_review"
  | "pending_decision"
  | "ready";

export interface EmployeeResult {
  employeeId: string;
  status: ParticipantStatus;
  rankable: boolean;
  reason: string | null;
  goalScore: number | null;
  competencyScore: number | null;
  rawScore: number | null;
  suggestedScore: number | null;
  finalScore: number | null;
  rating: number | null;
  needsDecision: boolean;
  decision: AdjustmentInput | null;
  rank: number | null; // competition ranking, ties share a rank
  tied: boolean;
  percentile: number | null; // 100 = top
  explanation: string[];
  evidenceFlag: EvidenceFlag | null;
  evidence: {
    goalsTotal: number;
    goalsDone: number;
    goalsLateWithReason: number;
    goalsBlocked: number;
    stretch: number;
    crossTeam: number;
  };
}

export interface Distribution {
  rating: number;
  label: string;
  count: number;
  share: number;
  guideShare: number;
}

export interface EngineOutput {
  orgMean: number | null;
  orgSd: number | null;
  reviewers: ReviewerStats[];
  employees: EmployeeResult[];
  high: EmployeeResult[];
  low: EmployeeResult[];
  distribution: Distribution[];
  pendingDecisions: number;
  blockers: { missingReviews: number; needsReviewer: number; pendingDecisions: number };
}

export const RATING_LABELS = [
  "",
  "Unsatisfactory",
  "Needs improvement",
  "Meets expectations",
  "Exceeds expectations",
  "Outstanding",
];

/** Guide distribution (bell curve). Shown for reference, never enforced. */
export const GUIDE_SHARE: Record<number, number> = { 5: 0.1, 4: 0.2, 3: 0.4, 2: 0.2, 1: 0.1 };

export const round2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo = 1, hi = 5) => Math.min(hi, Math.max(lo, n));

export function ratingFor(score: number): number {
  if (score >= 4.5) return 5;
  if (score >= 3.5) return 4;
  if (score >= 2.5) return 3;
  if (score >= 1.5) return 2;
  return 1;
}

function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function sd(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

/**
 * Score of a single review: weighted goal score blended with the competency average.
 * Goal weights are re-normalised over the goals that were actually scored.
 */
export function scoreReview(
  review: ReviewInput,
  goalWeights: Map<string, number>,
  cycle: CycleInput,
): { goal: number | null; competency: number | null; total: number | null } {
  const goalScores = review.scores.filter((s) => s.itemType === "goal");
  const compScores = review.scores.filter((s) => s.itemType === "competency");

  let goal: number | null = null;
  if (goalScores.length) {
    const totalWeight = goalScores.reduce((a, s) => a + (goalWeights.get(s.itemId) ?? 0), 0);
    goal =
      totalWeight > 0
        ? goalScores.reduce((a, s) => a + s.score * (goalWeights.get(s.itemId) ?? 0), 0) / totalWeight
        : mean(goalScores.map((s) => s.score));
  }
  const competency = compScores.length ? mean(compScores.map((s) => s.score)) : null;

  let total: number | null = null;
  if (goal !== null && competency !== null) total = goal * cycle.goalWeight + competency * cycle.competencyWeight;
  else total = goal ?? competency;
  return { goal, competency, total };
}

export function computeFairness(
  cycle: CycleInput,
  participants: ParticipantInput[],
  goals: GoalInput[],
  reviews: ReviewInput[],
  adjustments: AdjustmentInput[],
  options: EngineOptions = DEFAULT_OPTIONS,
): EngineOutput {
  const goalWeights = new Map(goals.map((g) => [g.id, g.weight]));
  const included = new Map(participants.filter((p) => !p.excluded).map((p) => [p.employeeId, p]));
  const adjByEmp = new Map(adjustments.map((a) => [a.employeeId, a]));

  // 1. Score every submitted manager review of an included participant.
  type Scored = { employeeId: string; reviewerId: string; goal: number | null; competency: number | null; total: number };
  const scored: Scored[] = [];
  for (const r of reviews) {
    if (r.status !== "submitted" || !included.has(r.employeeId)) continue;
    const s = scoreReview(r, goalWeights, cycle);
    if (s.total === null) continue;
    scored.push({ employeeId: r.employeeId, reviewerId: r.reviewerId, goal: s.goal, competency: s.competency, total: s.total });
  }

  // 2. Organisation baseline and each reviewer's pattern against it.
  const allTotals = scored.map((s) => s.total);
  const orgMean = allTotals.length ? mean(allTotals) : null;
  const orgSd = allTotals.length ? sd(allTotals) : null;

  const byReviewer = new Map<string, number[]>();
  for (const s of scored) byReviewer.set(s.reviewerId, [...(byReviewer.get(s.reviewerId) ?? []), s.total]);

  const reviewers: ReviewerStats[] = [];
  for (const [reviewerId, totals] of byReviewer) {
    const n = totals.length;
    const m = mean(totals);
    const spread = sd(totals);
    const bias = orgMean === null ? 0 : m - orgMean;
    const shrink = n / (n + options.shrinkK);
    const flags: ReviewerFlag[] = [];
    if (n < options.minTeamSize) flags.push("small_team");
    else {
      if (bias > options.biasThreshold) flags.push("lenient");
      if (bias < -options.biasThreshold) flags.push("harsh");
      if (spread < options.lowSpread) flags.push("low_spread");
    }
    const outlier = flags.includes("lenient") || flags.includes("harsh");
    const correction = outlier ? bias * shrink : 0;

    const parts: string[] = [
      `Average rating ${m.toFixed(2)} across ${n} review${n === 1 ? "" : "s"} vs company average ${orgMean?.toFixed(2)}.`,
    ];
    if (flags.includes("lenient")) parts.push(`Rates ${bias.toFixed(2)} above the company; suggested correction −${correction.toFixed(2)}.`);
    if (flags.includes("harsh")) parts.push(`Rates ${Math.abs(bias).toFixed(2)} below the company; suggested correction +${Math.abs(correction).toFixed(2)}.`);
    if (flags.includes("low_spread")) parts.push(`Gives nearly everyone the same score (spread ${spread.toFixed(2)}), which hides real differences.`);
    if (flags.includes("small_team")) parts.push(`Only ${n} review${n === 1 ? "" : "s"}: too few to judge this manager's pattern, so no correction.`);
    if (outlier) parts.push("This could also mean a genuinely strong or weak team, which is why HR decides.");

    reviewers.push({ reviewerId, n, mean: round2(m), sd: round2(spread), bias: round2(bias), shrink: round2(shrink), correction, flags, explanation: parts.join(" ") });
  }
  const statsBy = new Map(reviewers.map((r) => [r.reviewerId, r]));

  // 3. Per employee: blend reviewers (transfers), apply corrections, apply human decisions.
  const employees: EmployeeResult[] = participants.map((p) => {
    const myGoals = goals.filter((g) => g.employeeId === p.employeeId);
    const evidence = {
      goalsTotal: myGoals.length,
      goalsDone: myGoals.filter((g) => g.status === "done").length,
      goalsLateWithReason: myGoals.filter((g) => g.lateReason && g.status === "done").length,
      goalsBlocked: myGoals.filter((g) => g.status === "blocked" || g.status === "missed").length,
      stretch: myGoals.filter((g) => g.isStretch).length,
      crossTeam: myGoals.filter((g) => g.crossTeam).length,
    };
    const base: EmployeeResult = {
      employeeId: p.employeeId,
      status: "ready",
      rankable: p.rankable && !p.excluded,
      reason: p.reason,
      goalScore: null,
      competencyScore: null,
      rawScore: null,
      suggestedScore: null,
      finalScore: null,
      rating: null,
      needsDecision: false,
      decision: adjByEmp.get(p.employeeId) ?? null,
      rank: null,
      tied: false,
      percentile: null,
      explanation: [],
      evidenceFlag: null,
      evidence,
    };

    if (p.excluded) return { ...base, status: "excluded", rankable: false, explanation: [p.reason ?? "Excluded from this cycle."] };
    if (!p.reviewerId || !p.reviewerActive) {
      return { ...base, status: "needs_reviewer", explanation: ["No active reviewer. HR needs to assign one (e.g. the skip-level manager)."] };
    }

    const primary = scored.find((s) => s.employeeId === p.employeeId && s.reviewerId === p.reviewerId);
    if (!primary) return { ...base, status: "missing_review", explanation: ["Manager review not submitted yet."] };

    const secondary = p.secondaryReviewerId
      ? scored.find((s) => s.employeeId === p.employeeId && s.reviewerId === p.secondaryReviewerId)
      : undefined;
    const secW = secondary ? p.secondaryMonths / 12 : 0;
    const priW = 1 - secW;
    const parts = [{ s: primary, w: priW }, ...(secondary ? [{ s: secondary, w: secW }] : [])];

    const blend = (f: (s: Scored) => number | null) => {
      const vals = parts.filter((x) => f(x.s) !== null);
      if (!vals.length) return null;
      const w = vals.reduce((a, x) => a + x.w, 0);
      return vals.reduce((a, x) => a + (f(x.s) as number) * x.w, 0) / w;
    };
    const raw = blend((s) => s.total)!;
    const suggested = clamp(blend((s) => s.total - (statsBy.get(s.reviewerId)?.correction ?? 0))!);
    const changed = Math.abs(suggested - raw) >= options.minChange;

    const explanation: string[] = [];
    const goalScore = blend((s) => s.goal);
    const compScore = blend((s) => s.competency);
    explanation.push(
      `Goals ${goalScore?.toFixed(2) ?? "–"} × ${Math.round(cycle.goalWeight * 100)}% + competencies ${compScore?.toFixed(2) ?? "–"} × ${Math.round(cycle.competencyWeight * 100)}% = ${raw.toFixed(2)}.`,
    );
    if (secondary) {
      explanation.push(`Transfer: current manager weighted ${Math.round(priW * 12)}/12, previous manager ${p.secondaryMonths}/12.`);
    } else if (p.secondaryReviewerId) {
      explanation.push("Transfer: previous manager's review is missing, so only the current manager counts.");
    }
    for (const { s } of parts) {
      const st = statsBy.get(s.reviewerId);
      if (st && st.correction !== 0) {
        explanation.push(
          `Reviewer rates ${st.bias > 0 ? "high" : "low"} (${st.bias > 0 ? "+" : ""}${st.bias.toFixed(2)} vs company): suggested ${st.correction > 0 ? "−" : "+"}${Math.abs(st.correction).toFixed(2)}.`,
        );
      }
    }

    // Evidence check: compare the goal rating with what happened to the goals.
    let evidenceFlag: EvidenceFlag | null = null;
    if (goalScore !== null && evidence.goalsTotal > 0) {
      const doneShare = evidence.goalsDone / evidence.goalsTotal;
      if (goalScore >= 4.5 && doneShare < 0.5) {
        evidenceFlag = "rating_above_evidence";
        explanation.push(`Goal rating ${goalScore.toFixed(2)} but only ${evidence.goalsDone}/${evidence.goalsTotal} goals done: check the evidence.`);
      } else if (goalScore <= 2.5 && doneShare >= 0.75) {
        evidenceFlag = "rating_below_evidence";
        explanation.push(`Goal rating ${goalScore.toFixed(2)} but ${evidence.goalsDone}/${evidence.goalsTotal} goals done: check the evidence.`);
      }
    }

    const decision = adjByEmp.get(p.employeeId) ?? null;
    let final: number;
    let status: ParticipantStatus = "ready";
    if (decision) {
      final = decision.finalScore;
      explanation.push(`HR decision (${decision.decision.replace("_", " ")}): ${decision.reason}`);
    } else if (changed) {
      final = suggested; // provisional until HR decides
      status = "pending_decision";
      explanation.push("Waiting for an HR decision on the suggested adjustment.");
    } else {
      final = raw;
    }

    return {
      ...base,
      status,
      goalScore: goalScore === null ? null : round2(goalScore),
      competencyScore: compScore === null ? null : round2(compScore),
      rawScore: round2(raw),
      suggestedScore: round2(suggested),
      finalScore: round2(final),
      rating: ratingFor(final),
      needsDecision: changed && !decision,
      explanation,
      evidenceFlag,
    };
  });

  // 4. Rank rankable people with a score. Ties share a rank and are marked.
  const ranked = employees
    .filter((e) => e.rankable && e.finalScore !== null)
    .sort((a, b) => (b.finalScore! - a.finalScore!) || a.employeeId.localeCompare(b.employeeId));
  ranked.forEach((e, i) => {
    const firstIdx = ranked.findIndex((x) => x.finalScore === e.finalScore);
    e.rank = firstIdx + 1;
    e.tied = ranked.filter((x) => x.finalScore === e.finalScore).length > 1;
    e.percentile = ranked.length === 1 ? 100 : Math.round((1 - i / (ranked.length - 1)) * 100);
  });

  // 5. High and low performers, each with reasons.
  const topN = Math.max(1, Math.round(ranked.length * 0.2));
  const bottomN = Math.max(1, Math.round(ranked.length * 0.1));
  const high = ranked.filter((e, i) => i < topN && e.finalScore! >= 3.5);
  const low = ranked.filter((e, i) => (i >= ranked.length - bottomN && e.finalScore! < 3) || e.finalScore! < 2.5);

  // 6. Distribution vs the guide curve.
  const distribution: Distribution[] = [5, 4, 3, 2, 1].map((rating) => {
    const count = ranked.filter((e) => e.rating === rating).length;
    return { rating, label: RATING_LABELS[rating], count, share: ranked.length ? count / ranked.length : 0, guideShare: GUIDE_SHARE[rating] };
  });

  const blockers = {
    missingReviews: employees.filter((e) => e.status === "missing_review").length,
    needsReviewer: employees.filter((e) => e.status === "needs_reviewer").length,
    pendingDecisions: employees.filter((e) => e.status === "pending_decision").length,
  };

  return {
    orgMean: orgMean === null ? null : round2(orgMean),
    orgSd: orgSd === null ? null : round2(orgSd),
    reviewers,
    employees,
    high,
    low: low.reverse(),
    distribution,
    pendingDecisions: blockers.pendingDecisions,
    blockers,
  };
}

/** One-line reason for the high/low lists, e.g. "4.62 · top 5% · 4/4 goals done · cross-team impact". */
export function performerReason(e: EmployeeResult): string {
  const bits: string[] = [];
  if (e.finalScore !== null) bits.push(e.finalScore.toFixed(2));
  if (e.percentile !== null) bits.push(e.percentile >= 50 ? `top ${Math.max(1, 100 - e.percentile)}%` : `bottom ${Math.max(1, e.percentile)}%`);
  if (e.evidence.goalsTotal) bits.push(`${e.evidence.goalsDone}/${e.evidence.goalsTotal} goals done`);
  if (e.evidence.goalsBlocked) bits.push(`${e.evidence.goalsBlocked} blocked or missed`);
  if (e.evidence.crossTeam) bits.push("cross-team impact");
  if (e.evidence.stretch) bits.push("stretch goal");
  if (e.rawScore !== null && e.finalScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1) {
    bits.push(`adjusted ${e.finalScore > e.rawScore ? "+" : ""}${(e.finalScore - e.rawScore).toFixed(2)} for reviewer pattern`);
  }
  if (e.evidenceFlag === "rating_above_evidence") bits.push("rating above goal evidence");
  if (e.evidenceFlag === "rating_below_evidence") bits.push("rating below goal evidence");
  if (e.tied) bits.push("tied");
  return bits.join(" · ");
}
