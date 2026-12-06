import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { CycleStatus, Json } from "@/types/database";
import { audit, getCycle, insertReminder, rpcError, updateParticipant } from "./repo";
import { computeCycleFairness } from "@/features/fairness/service";
import { RATING_LABELS } from "@/features/fairness/engine";
import { listCompetencies, listLearning } from "@/features/reviews/repo";

export async function createCycle(db: DbClient, input: { name: string; periodStart: string; periodEnd: string; reviewDeadline: string; goalWeight: number; minTenureDays: number; biasThreshold: number; minReviewsForFlag: number }) {
  const { data, error } = await db.rpc("create_cycle", {
    p_name: input.name,
    p_period_start: input.periodStart,
    p_period_end: input.periodEnd,
    p_review_deadline: input.reviewDeadline,
    p_goal_weight: input.goalWeight,
    p_min_tenure_days: input.minTenureDays,
    p_bias_threshold: input.biasThreshold,
    p_min_reviews_for_flag: input.minReviewsForFlag,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** HR's "to work on" line for a cycle: competencies scored below it show as things to work on. */
export async function setDevelopThreshold(db: DbClient, actor: string, cycleId: string, value: number) {
  const { error, count } = await db.from("cycles").update({ develop_below: value }, { count: "exact" }).eq("id", cycleId);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("Only HR can change this");
  await audit(db, actor, "cycle.develop_threshold", "cycle", cycleId, { value });
}

export async function advanceCycle(db: DbClient, cycleId: string, to: CycleStatus) {
  await rpcError(db.rpc("advance_cycle", { p_cycle: cycleId, p_to: to }));
}

/**
 * Publish: run the fairness engine one last time, refuse if anything is unresolved,
 * then write the results snapshot in one database transaction.
 */
export async function publishCycle(db: DbClient, cycleId: string) {
  const cycle = await getCycle(db, cycleId);
  if (!cycle) throw new Error("Cycle not found");
  const f = await computeCycleFairness(db, cycle);
  const { missingReviews, needsReviewer, pendingDecisions } = f.engine.blockers;
  if (missingReviews || needsReviewer) throw new Error(`${missingReviews + needsReviewer} people still have no completed review.`);
  if (pendingDecisions) throw new Error(`${pendingDecisions} suggested adjustments still need an HR decision.`);

  const [competencies, learning] = await Promise.all([listCompetencies(db), listLearning(db)]);
  const results = f.engine.employees
    .filter((e) => e.status !== "excluded" && e.finalScore !== null)
    .map((e) => {
      const review = f.managerReviews.find((r) => r.employee_id === e.employeeId && r.status === "submitted" && f.participants.find((p) => p.employee_id === e.employeeId)?.reviewer_id === r.reviewer_id);
      const goals = f.goals.filter((g) => g.employee_id === e.employeeId);
      const comps = competencies.map((c) => {
        const s = review?.scores.find((x) => x.competency_id === c.id);
        return { code: c.code, name: c.name, score: s?.score ?? null, comment: s?.comment ?? null };
      });
      const weakest = comps.filter((c) => c.score != null && c.score <= 3).sort((a, b) => (a.score ?? 5) - (b.score ?? 5))[0];
      const weakestId = weakest ? competencies.find((c) => c.code === weakest.code)?.id : undefined;
      return {
        employee_id: e.employeeId,
        final_score: e.finalScore,
        rating: e.rating,
        rankable: e.rankable,
        details: {
          label: e.rating ? RATING_LABELS[e.rating] : null,
          goal_score: e.goalScore,
          competency_score: e.competencyScore,
          adjusted: e.rawScore !== null && e.finalScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1,
          overall_comment: review?.overall_comment ?? null,
          goals: goals.map((g) => ({ title: g.title, score: review?.scores.find((x) => x.goal_id === g.id)?.score ?? null, comment: review?.scores.find((x) => x.goal_id === g.id)?.comment ?? null })),
          competencies: comps,
          learning: learning.filter((l) => l.competency_id === weakestId).map((l) => ({ title: l.title, format: l.format, minutes: l.minutes })),
        },
      };
    });
  await rpcError(db.rpc("publish_cycle", { p_cycle: cycleId, p_results: results as unknown as Json }));
  return results.length;
}

export async function assignReviewer(db: DbClient, actor: string, participantId: string, reviewerId: string) {
  await updateParticipant(db, participantId, { reviewer_id: reviewerId });
  await audit(db, actor, "participant.reassigned", "participant", participantId, { reviewer_id: reviewerId });
}

export async function extendDeadline(db: DbClient, actor: string, participantId: string, date: string, note: string | null) {
  await updateParticipant(db, participantId, { deadline_override: date, ...(note ? { note } : {}) });
  await audit(db, actor, "participant.extended", "participant", participantId, { deadline: date, note });
}

export async function setExcluded(db: DbClient, actor: string, participantId: string, excluded: boolean, note: string | null) {
  await updateParticipant(db, participantId, { excluded, ...(note ? { note } : {}) });
  await audit(db, actor, excluded ? "participant.excluded" : "participant.included", "participant", participantId, { note });
}

/**
 * Close the review step for people whose review isn't in: they're excluded with the reason
 * "not reviewed", so they get no rating this cycle. Recorded in the audit log.
 */
export async function closeWithoutReview(db: DbClient, actor: string, participantIds: string[], note: string) {
  for (const id of participantIds) {
    await updateParticipant(db, id, { excluded: true, reason_code: "not_reviewed", note });
    await audit(db, actor, "participant.closed_without_review", "participant", id, { note });
  }
  return participantIds.length;
}

/** Undo "closed without review" (only while reviews are still open). */
export async function reopenParticipant(db: DbClient, actor: string, participantId: string) {
  await updateParticipant(db, participantId, { excluded: false, reason_code: null, note: null });
  await audit(db, actor, "participant.reopened", "participant", participantId, {});
}

export async function setRankable(db: DbClient, actor: string, participantId: string, rankable: boolean) {
  await updateParticipant(db, participantId, { rankable });
  await audit(db, actor, "participant.rankable", "participant", participantId, { rankable });
}

export async function remindReviewer(db: DbClient, actor: string, cycleId: string, reviewerId: string, message: string) {
  await insertReminder(db, { cycle_id: cycleId, to_employee_id: reviewerId, message, sent_by: actor });
  await audit(db, actor, "reminder.sent", "employee", reviewerId, { message });
}

export async function resetDemo(db: DbClient) {
  await rpcError(db.rpc("reset_demo"));
}

// ---- Reads used by pages (the feature's public API) ----
export { getCurrentCycle, getCycle, listCycles, listTransitions, listAudit, listParticipants, listReminders } from "./repo";

export async function countIncluded(db: DbClient, cycleIds: string[]) {
  const counts = await Promise.all(cycleIds.map((id) => db.from("participants").select("id", { count: "exact", head: true }).eq("cycle_id", id).eq("excluded", false)));
  return new Map(cycleIds.map((id, i) => [id, counts[i].count ?? 0]));
}

/** A manager's own rating average vs the company (aggregates only, computed in the database). */
export async function myRatingPattern(db: DbClient, cycleId: string) {
  const { data } = await db.rpc("my_rating_pattern", { p_cycle: cycleId });
  return data?.[0] ?? null;
}
