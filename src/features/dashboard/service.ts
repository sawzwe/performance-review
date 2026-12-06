import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle } from "@/features/cycles/repo";
import { listCheckIns } from "@/features/check-ins/repo";
import { computeCycleFairness } from "@/features/fairness/service";
import { GUIDE_SHARE, RATING_LABELS } from "@/features/fairness/engine";
import { boxFor, delivery, type Box, type Potential } from "./zones";

export type Placed = {
  id: string;
  name: string;
  title: string;
  department: string | null;
  score: number;
  rating: number;
  adjusted: boolean;
  rankable: boolean;
  potential: Potential | null; // the manager's call; null until their review is in
  box: Box | null;
  goals: ReturnType<typeof delivery>;
};

/** Check-in mood per quarter of the cycle: an engagement trend, not a filter. */
export type Quarter = {
  index: number; // 1..4
  start: string;
  end: string;
  mood: number | null; // average check-in mood, 1..5
  checkIns: number;
  checkInDate: string | null; // typical check-in day in this quarter
};

export type HrDashboard = NonNullable<Awaited<ReturnType<typeof loadHrDashboard>>>;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addMonths = (date: string, m: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + m);
  return iso(d);
};

/**
 * Everything the HR home screen charts for the current cycle, optionally for one department.
 * The fairness engine runs company-wide (manager patterns need the whole company);
 * the department filter only narrows what is shown.
 */
export async function loadHrDashboard(db: DbClient, opts: { department?: string | null; today?: Date } = {}) {
  const today = iso(opts.today ?? new Date());
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [f, checkIns] = await Promise.all([computeCycleFairness(db, cycle), listCheckIns(db, cycle.id)]);

  const deptOf = (id: string) => f.people.get(id)?.department ?? null;
  const departments = [...new Set(f.participants.map((p) => deptOf(p.employee_id)).filter((d): d is string => !!d))].sort();
  const dept = opts.department && departments.includes(opts.department) ? opts.department : null;
  const inScope = (id: string) => !dept || deptOf(id) === dept;

  // 9-box placements: everyone in scope with a final score.
  const placed: Placed[] = [];
  let missingReview = 0;
  let needsReviewer = 0;
  for (const e of f.engine.employees) {
    if (!inScope(e.employeeId) || e.status === "excluded") continue;
    if (e.status === "missing_review") missingReview++;
    if (e.status === "needs_reviewer") needsReviewer++;
    if (e.finalScore === null || e.rating === null) continue;
    const p = f.people.get(e.employeeId)!;
    const part = f.participants.find((x) => x.employee_id === e.employeeId);
    const pot = (f.managerReviews.find((r) => r.employee_id === e.employeeId && r.reviewer_id === part?.reviewer_id && r.status === "submitted")?.potential ?? null) as Potential | null;
    const goals = delivery(f.goals.filter((g) => g.employee_id === e.employeeId).map((g) => ({ status: g.status, isStretch: g.is_stretch, crossTeam: g.cross_team })));
    placed.push({
      id: p.id,
      name: p.fullName,
      title: p.title,
      department: p.department,
      score: e.finalScore,
      rating: e.rating,
      adjusted: e.rawScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1,
      rankable: e.rankable,
      potential: pot,
      box: pot ? boxFor(e.finalScore, pot) : null,
      goals,
    });
  }
  placed.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // Rating spread for the people in scope (ranked people only, like the fairness board).
  const ranked = placed.filter((p) => p.rankable);
  const distribution = [5, 4, 3, 2, 1].map((rating) => {
    const count = ranked.filter((p) => p.rating === rating).length;
    return { rating, label: RATING_LABELS[rating], count, share: ranked.length ? count / ranked.length : 0, guideShare: GUIDE_SHARE[rating] };
  });

  // Mood through the year, per quarter of the cycle.
  const moods = checkIns.filter((c) => inScope(c.employee_id));
  const quarters: Quarter[] = [0, 1, 2, 3].map((i) => {
    const start = addMonths(cycle.period_start, i * 3);
    const end = iso(new Date(new Date(`${addMonths(cycle.period_start, (i + 1) * 3)}T00:00:00Z`).getTime() - 86_400_000));
    const qMoods = moods.filter((c) => c.held_on >= start && c.held_on <= end);
    const rated = qMoods.filter((c) => c.mood !== null);
    const dates = qMoods.map((c) => c.held_on).sort();
    return {
      index: i + 1,
      start,
      end,
      mood: rated.length ? Math.round((rated.reduce((a, c) => a + (c.mood ?? 0), 0) / rated.length) * 10) / 10 : null,
      checkIns: qMoods.length,
      checkInDate: dates.length ? dates[Math.floor(dates.length / 2)] : null,
    };
  });
  const currentQuarter = quarters.find((q) => today >= q.start && today <= q.end)?.index ?? (today > cycle.period_end ? 4 : 1);

  return {
    cycle,
    today,
    department: dept,
    departments,
    placed,
    unplaced: { missingReview, needsReviewer },
    pendingDecisions: f.engine.employees.filter((e) => inScope(e.employeeId) && e.needsDecision).length,
    distribution,
    quarters,
    currentQuarter,
    timeline: {
      start: cycle.period_start,
      end: cycle.period_end,
      reviewDeadline: cycle.review_deadline,
      status: cycle.status,
    },
  };
}
