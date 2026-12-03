/**
 * Turns engine results into explanation lines with translation keys and values,
 * so every number on the fairness board can say how it was worked out in either language.
 * Pure: no I/O.
 */
import type { EmployeeResult, ReviewerStats } from "./engine";

export type Line = { key: string; values?: Record<string, string | number> };

const f2 = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n.toFixed(2));

export function explainReviewer(r: ReviewerStats, orgMean: number | null): Line[] {
  const lines: Line[] = [{ key: "reviewer.average", values: { mean: f2(r.mean), n: r.n, org: f2(orgMean) } }];
  if (r.flags.includes("lenient")) lines.push({ key: "reviewer.lenient", values: { bias: f2(r.bias), trust: Math.round(r.shrink * 100), correction: f2(r.correction) } });
  if (r.flags.includes("harsh")) lines.push({ key: "reviewer.harsh", values: { bias: f2(Math.abs(r.bias)), trust: Math.round(r.shrink * 100), correction: f2(Math.abs(r.correction)) } });
  if (r.flags.includes("low_spread")) lines.push({ key: "reviewer.lowSpread", values: { sd: f2(r.sd) } });
  if (r.flags.includes("small_team")) lines.push({ key: "reviewer.smallTeam", values: { n: r.n } });
  if (r.flags.includes("lenient") || r.flags.includes("harsh")) lines.push({ key: "reviewer.couldBeReal" });
  return lines;
}

export type EmployeeContext = {
  goalWeight: number;
  reviewers: { stats: ReviewerStats | undefined; name: string }[];
  transfer: { months: number; previousMissing: boolean } | null;
};

export function explainEmployee(e: EmployeeResult, ctx: EmployeeContext): Line[] {
  switch (e.status) {
    case "excluded":
      return [{ key: `employee.excluded.${e.reason ?? "other"}` }];
    case "needs_reviewer":
      return [{ key: "employee.needsReviewer" }];
    case "missing_review":
      return [{ key: "employee.missingReview" }];
  }
  const lines: Line[] = [
    {
      key: "employee.formula",
      values: { goals: f2(e.goalScore), gw: Math.round(ctx.goalWeight * 100), comp: f2(e.competencyScore), cw: Math.round((1 - ctx.goalWeight) * 100), raw: f2(e.rawScore) },
    },
  ];
  if (ctx.transfer) {
    lines.push(
      ctx.transfer.previousMissing
        ? { key: "employee.transferMissing" }
        : { key: "employee.transfer", values: { current: 12 - ctx.transfer.months, previous: ctx.transfer.months } },
    );
  }
  for (const { stats: r, name } of ctx.reviewers) {
    if (r && r.correction !== 0) {
      lines.push({ key: r.bias > 0 ? "employee.reviewerHigh" : "employee.reviewerLow", values: { name, bias: f2(Math.abs(r.bias)), correction: f2(Math.abs(r.correction)) } });
    }
  }
  if (e.evidenceFlag) {
    lines.push({ key: e.evidenceFlag === "rating_above_evidence" ? "employee.aboveEvidence" : "employee.belowEvidence", values: { goals: f2(e.goalScore), done: e.evidence.goalsDone, total: e.evidence.goalsTotal } });
  }
  if (e.decision) {
    lines.push({ key: `employee.decision.${e.decision.decision}`, values: { final: f2(e.decision.finalScore), reason: e.decision.reason } });
  } else if (e.needsDecision) {
    lines.push({ key: "employee.pending", values: { suggested: f2(e.suggestedScore) } });
  }
  if (!e.rankable) lines.push({ key: `employee.notRanked.${e.reason === "new_joiner" ? "new_joiner" : "other"}` });
  return lines;
}
