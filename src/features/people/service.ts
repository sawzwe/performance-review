import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { Cycle } from "@/features/cycles/repo";
import { listGoals } from "@/features/goals/repo";
import { listCheckIns } from "@/features/check-ins/repo";
import { listCompetencies, listReviews } from "@/features/reviews/repo";
import { summarize } from "./summary";

export { listPeople, isActive } from "./repo";

/** Everything needed to show one person in one cycle, as the signed-in user (RLS applies). */
export async function loadPersonInCycle(db: DbClient, cycle: Cycle, employeeId: string, viewerId: string) {
  const [goals, checkIns, competencies, myReviews, participant] = await Promise.all([
    listGoals(db, cycle.id, employeeId),
    listCheckIns(db, cycle.id, employeeId),
    listCompetencies(db),
    listReviews(db, cycle.id, { employeeId, reviewerId: viewerId }),
    db.from("participants").select("*").eq("cycle_id", cycle.id).eq("employee_id", employeeId).maybeSingle().then((r) => r.data),
  ]);
  const managerReview = myReviews.find((r) => r.kind === "manager");
  const summary = summarize({
    goals: goals.map((g) => ({ title: g.title, status: g.status, progress: g.progress, priority: g.priority, crossTeam: g.cross_team, crossTeamNote: g.cross_team_note, isStretch: g.is_stretch, lateReason: g.late_reason })),
    checkIns: checkIns.map((c) => ({ heldOn: c.held_on, mood: c.mood, blockers: c.blockers, highlights: c.highlights })),
    competencyScores: managerReview?.scores.filter((s) => s.competency_id).map((s) => ({ code: competencies.find((c) => c.id === s.competency_id)?.code ?? "", score: s.score })),
  });
  return { goals, checkIns, competencies, myReviews, participant, summary };
}
