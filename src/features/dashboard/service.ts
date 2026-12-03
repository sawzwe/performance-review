import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle } from "@/features/cycles/repo";
import { listCheckIns } from "@/features/check-ins/repo";
import { computeCycleFairness } from "@/features/fairness/service";
import { GUIDE_SHARE, RATING_LABELS } from "@/features/fairness/engine";
import { delivery, zoneFor, type CheckKind, type Zone } from "./zones";

export type Placed = {
  id: string;
  name: string;
  title: string;
  department: string | null;
  score: number;
  rating: number;
  adjusted: boolean;
  rankable: boolean;
  zone: Zone;
  check: CheckKind;
  goals: ReturnType<typeof delivery>;
};

export type Quarter = {
  index: number; // 1..4
  start: string;
  end: string;
  goalsDue: number;
  goalsDone: number;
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
export async function loadHrDashboard(db: DbClient, opts: { department?: string | null; quarter?: number | null; today?: Date } = {}) {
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
    const goals = delivery(f.goals.filter((g) => g.employee_id === e.employeeId).map((g) => ({ status: g.status, isStretch: g.is_stretch, crossTeam: g.cross_team })));
    const { zone, check } = zoneFor(e.finalScore, goals.share);
    placed.push({
      id: p.id,
      name: p.fullName,
      title: p.title,
      department: p.department,
      score: e.finalScore,
      rating: e.rating,
      adjusted: e.rawScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1,
      rankable: e.rankable,
      zone,
      check,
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

  // The year in quarters: goals due vs done, and how check-ins felt.
  const goals = f.goals.filter((g) => inScope(g.employee_id));
  const moods = checkIns.filter((c) => inScope(c.employee_id));
  const quarters: Quarter[] = [0, 1, 2, 3].map((i) => {
    const start = addMonths(cycle.period_start, i * 3);
    const end = iso(new Date(new Date(`${addMonths(cycle.period_start, (i + 1) * 3)}T00:00:00Z`).getTime() - 86_400_000));
    const within = (d: string | null) => !!d && d >= start && d <= end;
    const qMoods = moods.filter((c) => within(c.held_on));
    const rated = qMoods.filter((c) => c.mood !== null);
    const dates = qMoods.map((c) => c.held_on).sort();
    return {
      index: i + 1,
      start,
      end,
      goalsDue: goals.filter((g) => within(g.due_date)).length,
      goalsDone: goals.filter((g) => g.status === "done" && within(g.completed_at)).length,
      mood: rated.length ? Math.round((rated.reduce((a, c) => a + (c.mood ?? 0), 0) / rated.length) * 10) / 10 : null,
      checkIns: qMoods.length,
      checkInDate: dates.length ? dates[Math.floor(dates.length / 2)] : null,
    };
  });
  const currentQuarter = quarters.find((q) => today >= q.start && today <= q.end)?.index ?? (today > cycle.period_end ? 4 : 1);

  // One quarter in detail (goals due in it, check-ins held in it).
  const q = opts.quarter && opts.quarter >= 1 && opts.quarter <= 4 ? quarters[opts.quarter - 1] : null;
  const scopePeople = f.participants.filter((p) => !p.excluded && inScope(p.employee_id) && f.people.get(p.employee_id));
  const ref = (id: string) => {
    const p = f.people.get(id)!;
    return { id: p.id, name: p.fullName, department: p.department };
  };
  const quarterDetail = q
    ? (() => {
        const within = (d: string | null) => !!d && d >= q.start && d <= q.end;
        const due = goals.filter((g) => within(g.due_date));
        // Estimates are ranges: up to 2 days late still counts as on time.
        const lateDays = (g: (typeof due)[number]) => (g.completed_at && g.due_date ? Math.round((new Date(g.completed_at).getTime() - new Date(g.due_date).getTime()) / 86_400_000) : 0);
        const done = due.filter((g) => g.status === "done");
        const onTime = done.filter((g) => lateDays(g) <= 2);
        const late = done.filter((g) => lateDays(g) > 2);
        const stuck = due.filter((g) => g.status === "blocked" || g.status === "missed");
        const open = due.filter((g) => g.status !== "done" && g.status !== "blocked" && g.status !== "missed");
        const held = moods.filter((c) => within(c.held_on));
        const rated = held.filter((c) => c.mood !== null);
        return {
          ...q,
          goals: {
            total: due.length,
            onTime: onTime.length,
            lateExplained: late.filter((g) => g.late_reason).length,
            lateUnexplained: late.filter((g) => !g.late_reason).length,
            open: open.length,
            stuck: stuck.length,
          },
          unfinished: [...stuck, ...open, ...late.filter((g) => !g.late_reason)]
            .map((g) => ({ id: g.id, person: ref(g.employee_id), title: g.title, status: g.status, due: g.due_date!, lateReason: g.late_reason, daysLate: g.status === "done" ? lateDays(g) : null, overdueDays: g.status !== "done" && g.status !== "missed" && g.due_date! < today ? Math.round((new Date(today).getTime() - new Date(g.due_date!).getTime()) / 86_400_000) : null }))
            .sort((a, b) => a.due.localeCompare(b.due)),
          checkIns: {
            held: new Set(held.map((c) => c.employee_id)).size,
            people: scopePeople.length,
            mood: rated.length ? Math.round((rated.reduce((a, c) => a + (c.mood ?? 0), 0) / rated.length) * 10) / 10 : null,
          },
          lowMood: held
            .filter((c) => c.mood !== null && c.mood <= 2)
            .map((c) => ({ id: c.id, person: ref(c.employee_id), mood: c.mood!, blockers: c.blockers, heldOn: c.held_on }))
            .sort((a, b) => a.mood - b.mood),
        };
      })()
    : null;

  return {
    cycle,
    today,
    quarter: quarterDetail,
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
