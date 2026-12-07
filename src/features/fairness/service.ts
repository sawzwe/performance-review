import "server-only";
import { cache } from "react";
import { priorityWeight } from "@/features/goals/priority";
import type { DbClient } from "@/shared/supabase/server";
import { computeFairness, type EngineOutput } from "./engine";
import type { Cycle, Participant } from "@/features/cycles/repo";
import { getCurrentCycle, listParticipants } from "@/features/cycles/repo";
import { explainEmployee, explainReviewer } from "./explain";
import { groupDecisions, ratingChange, teamRead } from "./team";
import { listGoals, type Goal } from "@/features/goals/repo";
import { listAdjustments, listReviews, type ReviewWithScores } from "@/features/reviews/repo";
import { isActive, listPeople, type Person } from "@/features/people/repo";

export type CycleFairness = {
  cycle: Cycle;
  engine: EngineOutput;
  people: Map<string, Person>;
  participants: Participant[];
  goals: Goal[];
  managerReviews: ReviewWithScores[];
  selfReviews: ReviewWithScores[];
  peerReviews: ReviewWithScores[];
};

/**
 * Loads everything for one cycle (as the signed-in HR user) and runs the pure engine on it.
 * Once per page render: the step bar and the page both need it.
 */
export const computeCycleFairness = cache(async (db: DbClient, cycle: Cycle): Promise<CycleFairness> => {
  const [people, participants, goals, reviews, adjustments] = await Promise.all([
    listPeople(db),
    listParticipants(db, cycle.id),
    listGoals(db, cycle.id, undefined, { agreedOnly: true }),
    listReviews(db, cycle.id),
    listAdjustments(db, cycle.id),
  ]);
  const managerReviews = reviews.filter((r) => r.kind === "manager");
  const selfReviews = reviews.filter((r) => r.kind === "self");
  const peerReviews = reviews.filter((r) => r.kind === "peer" && r.status === "submitted");

  const engine = computeFairness(
    { goalWeight: Number(cycle.goal_weight), competencyWeight: Number(cycle.competency_weight ?? 1 - Number(cycle.goal_weight)) },
    participants.map((p) => ({
      employeeId: p.employee_id,
      reviewerId: p.reviewer_id,
      reviewerActive: p.reviewer_id ? isActive(people.get(p.reviewer_id) ?? { endDate: null }) : false,
      secondaryReviewerId: p.secondary_reviewer_id,
      secondaryMonths: p.secondary_months,
      excluded: p.excluded,
      rankable: p.rankable,
      reason: p.reason_code,
    })),
    goals.map((g) => ({ id: g.id, employeeId: g.employee_id, weight: priorityWeight(g.priority), status: g.status, isStretch: g.is_stretch, crossTeam: g.cross_team, lateReason: g.late_reason })),
    managerReviews.map((r) => ({
      employeeId: r.employee_id,
      reviewerId: r.reviewer_id,
      status: r.status,
      scores: r.scores.map((s) => ({ itemType: s.goal_id ? ("goal" as const) : ("competency" as const), itemId: (s.goal_id ?? s.competency_id)!, score: s.score })),
    })),
    adjustments.map((a) => ({ employeeId: a.employee_id, finalScore: Number(a.final_score), decision: a.decision as "accept_suggested" | "keep_raw" | "override", reason: a.reason })),
    {
      biasThreshold: Number(cycle.bias_threshold),
      minTeamSize: cycle.min_reviews_for_flag,
      shrinkK: Number(cycle.shrink_k),
      lowSpread: 0.3,
      minChange: 0.1,
    },
  );
  return { cycle, engine, people, participants, goals, managerReviews, selfReviews, peerReviews };
});

/** Per-reviewer progress, used for the "who is late" list. */
export function reviewerProgress(f: CycleFairness, today = new Date()) {
  const rows = new Map<string, { reviewerId: string; total: number; submitted: number; drafts: number; deadline: string; overdue: boolean; participantIds: string[] }>();
  for (const p of f.participants) {
    if (p.excluded || !p.reviewer_id) continue;
    const reviewer = f.people.get(p.reviewer_id);
    if (!reviewer || !isActive(reviewer, today)) continue;
    const review = f.managerReviews.find((r) => r.employee_id === p.employee_id && r.reviewer_id === p.reviewer_id);
    const deadline = p.deadline_override ?? f.cycle.review_deadline;
    const row = rows.get(p.reviewer_id) ?? { reviewerId: p.reviewer_id, total: 0, submitted: 0, drafts: 0, deadline, overdue: false, participantIds: [] };
    row.total += 1;
    if (review?.status === "submitted") row.submitted += 1;
    else {
      if (review) row.drafts += 1;
      row.participantIds.push(p.id);
      if (deadline > row.deadline) row.deadline = deadline; // latest deadline among their open items
      if (new Date(deadline + "T23:59:59+07:00") < today) row.overdue = true;
    }
    rows.set(p.reviewer_id, row);
  }
  return [...rows.values()].sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.total - b.submitted - (a.total - a.submitted));
}

/** Everything the fairness board shows, with explanation lines ready to translate. */
export async function loadFairnessBoard(db: DbClient) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const f = await computeCycleFairness(db, cycle);
  const stats = new Map(f.engine.reviewers.map((r) => [r.reviewerId, r]));
  const participantOf = new Map(f.participants.map((p) => [p.employee_id, p]));
  const submitted = new Set(f.managerReviews.filter((r) => r.status === "submitted").map((r) => `${r.employee_id}:${r.reviewer_id}`));
  const person = (id: string | null | undefined) => {
    const p = id ? f.people.get(id) : undefined;
    return p ? { id: p.id, name: p.fullName, title: p.title, department: p.department } : null;
  };

  const employees = f.engine.employees.map((e) => {
    const p = participantOf.get(e.employeeId)!;
    const transfer = p.secondary_reviewer_id
      ? { months: p.secondary_months, previousMissing: !submitted.has(`${e.employeeId}:${p.secondary_reviewer_id}`) }
      : null;
    return {
      ...e,
      person: person(e.employeeId)!,
      reviewer: person(p.reviewer_id),
      previousReviewer: person(p.secondary_reviewer_id),
      /** The rating word this decision changes, if any (Good → Great). */
      change: ratingChange(e.rawScore, e.suggestedScore),
      why: explainEmployee(e, { goalWeight: Number(cycle.goal_weight), reviewers: [{ stats: stats.get(p.reviewer_id ?? ""), name: person(p.reviewer_id)?.name ?? "–" }, ...(transfer && !transfer.previousMissing ? [{ stats: stats.get(p.secondary_reviewer_id!), name: person(p.secondary_reviewer_id)?.name ?? "–" }] : [])], transfer }),
    };
  });

  const reviewers = f.engine.reviewers
    .map((r) => ({
      ...r,
      person: person(r.reviewerId)!,
      pending: employees.filter((e) => e.needsDecision && (participantOf.get(e.employeeId)?.reviewer_id === r.reviewerId || participantOf.get(e.employeeId)?.secondary_reviewer_id === r.reviewerId)).length,
      why: explainReviewer(r, f.engine.orgMean),
    }))
    .sort((a, b) => Math.abs(b.bias) - Math.abs(a.bias));

  const byId = new Map(employees.map((e) => [e.employeeId, e]));

  // Decide per manager: one card per flagged manager, with the one fact HR needs to tell
  // "strict manager" from "weaker team": goals done and peers' view, which the manager
  // didn't score themself.
  const flagged = new Set(reviewers.filter((r) => r.flags.includes("lenient") || r.flags.includes("harsh")).map((r) => r.reviewerId));
  const grouped = groupDecisions(
    employees.map((e) => ({ employeeId: e.employeeId, reviewerId: participantOf.get(e.employeeId)?.reviewer_id ?? null, secondaryReviewerId: participantOf.get(e.employeeId)?.secondary_reviewer_id ?? null, inPlay: e.needsDecision || !!e.decision })),
    flagged,
  );
  const peerAvg = new Map<string, number[]>();
  for (const r of f.peerReviews) {
    if (!r.scores.length) continue;
    const list = peerAvg.get(r.employee_id) ?? [];
    list.push(r.scores.reduce((a, s) => a + s.score, 0) / r.scores.length);
    peerAvg.set(r.employee_id, list);
  }
  const scored = employees.filter((e) => e.rawScore !== null);
  const goalsOf = (list: typeof employees) => ({ done: list.reduce((a, e) => a + e.evidence.goalsDone, 0), total: list.reduce((a, e) => a + e.evidence.goalsTotal, 0) });
  const peersOf = (list: typeof employees) => {
    const avgs = list.flatMap((e) => { const xs = peerAvg.get(e.employeeId); return xs ? [xs.reduce((a, b) => a + b, 0) / xs.length] : []; });
    return avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 100) / 100 : null;
  };
  const company = { goals: goalsOf(scored), peers: peersOf(scored) };
  // Every manager, flagged or not: their team, the facts that tell "strict manager" from
  // "weaker team", and (when flagged) who follows the team decision and who is decided alone.
  const managers = reviewers.map((r) => {
    const g = grouped.teams.get(r.reviewerId) ?? { followers: [], exceptions: [] };
    const flaggedHere = flagged.has(r.reviewerId);
    const team = scored.filter((e) => participantOf.get(e.employeeId)?.reviewer_id === r.reviewerId);
    const followers = g.followers.map((id) => byId.get(id)!);
    // Once everyone is decided, the team's decision is the one most people got; anyone
    // decided differently is counted, not hidden.
    const accepted = followers.filter((e) => e.decision?.decision === "accept_suggested");
    const kept = followers.filter((e) => e.decision?.decision === "keep_raw");
    const allDecided = followers.every((e) => e.decision);
    const main = accepted.length >= kept.length ? accepted : kept;
    const state = !flaggedHere ? "inLine" : !followers.length ? "none" : !allDecided ? "open" : !main.length ? "mixed" : main === accepted ? "corrected" : "kept";
    return {
      reviewer: r,
      flagged: flaggedHere,
      team,
      followers: new Set(g.followers),
      exceptions: g.exceptions.map((id) => byId.get(id)!),
      state: state as "inLine" | "none" | "open" | "corrected" | "kept" | "mixed",
      reason: state === "corrected" || state === "kept" ? main[0].decision!.reason : null,
      /** People in the team decided differently from the team decision. */
      differ: state === "corrected" || state === "kept" ? followers.length - main.length : 0,
      pending: followers.filter((e) => e.needsDecision).length + g.exceptions.filter((id) => byId.get(id)!.needsDecision).length,
      goals: { team: goalsOf(team), company: company.goals },
      peers: { team: peersOf(team), company: company.peers },
      read: teamRead(r.bias, goalsOf(team), company.goals),
    };
  });
  managers.sort((a, b) => Number(b.flagged) - Number(a.flagged) || b.pending - a.pending || Math.abs(b.reviewer.bias) - Math.abs(a.reviewer.bias));

  return {
    managers,
    others: grouped.others.map((id) => byId.get(id)!),
    cycle,
    locked: cycle.status === "published",
    orgMean: f.engine.orgMean,
    reviewers,
    employees,
    pending: employees.filter((e) => e.needsDecision),
    decided: employees.filter((e) => e.decision),
    high: f.engine.high.map((e) => byId.get(e.employeeId)!),
    low: f.engine.low.map((e) => byId.get(e.employeeId)!),
    distribution: f.engine.distribution,
    blockers: f.engine.blockers,
  };
}

export type FairnessBoard = NonNullable<Awaited<ReturnType<typeof loadFairnessBoard>>>;
