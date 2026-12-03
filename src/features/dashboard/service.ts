import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle, listReminders } from "@/features/cycles/repo";
import { computeCycleFairness, reviewerProgress } from "@/features/fairness/service";
import type { EmployeeResult, ReviewerFlag } from "@/features/fairness/engine";

export type PersonRef = { id: string; name: string; title: string; department: string | null };

export type HrDashboard = Awaited<ReturnType<typeof loadHrDashboard>>;

/**
 * Everything the HR home screen shows for the current cycle, in one pass.
 * Reuses the fairness engine so the numbers here match the fairness board exactly.
 */
export async function loadHrDashboard(db: DbClient, today = new Date()) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [f, reminders] = await Promise.all([computeCycleFairness(db, cycle), listReminders(db, cycle.id)]);
  const lastReminded = new Map<string, string>();
  for (const r of reminders) if (!lastReminded.has(r.to_employee_id)) lastReminded.set(r.to_employee_id, r.sent_at); // newest first
  const ref = (id: string | null): PersonRef | null => {
    const p = id ? f.people.get(id) : undefined;
    return p ? { id: p.id, name: p.fullName, title: p.title, department: p.department } : null;
  };

  const included = f.engine.employees.filter((e) => e.status !== "excluded");
  const reviewed = (e: EmployeeResult) => e.status === "ready" || e.status === "pending_decision";

  // Progress by department
  const depts = new Map<string, { name: string; total: number; done: number }>();
  for (const e of included) {
    const name = f.people.get(e.employeeId)?.department ?? "—";
    const d = depts.get(name) ?? { name, total: 0, done: 0 };
    d.total += 1;
    if (reviewed(e)) d.done += 1;
    depts.set(name, d);
  }

  // Reviewers who still owe reviews. A reviewer can have some items extended and
  // others overdue, so the badge uses the earliest overdue deadline.
  const nowStr = today.toISOString().slice(0, 10);
  const submittedFor = new Set(f.managerReviews.filter((r) => r.status === "submitted").map((r) => `${r.employee_id}:${r.reviewer_id}`));
  const owing = reviewerProgress(f, today)
    .filter((r) => r.submitted < r.total)
    .map((r) => {
      const open = f.participants.filter((p) => p.reviewer_id === r.reviewerId && !p.excluded && !submittedFor.has(`${p.employee_id}:${p.reviewer_id}`));
      const deadlines = open.map((p) => p.deadline_override ?? cycle.review_deadline);
      const overdue = deadlines.filter((d) => d < nowStr).sort();
      const extended = open.filter((p) => p.deadline_override && p.deadline_override > cycle.review_deadline).map((p) => p.deadline_override!).sort();
      return {
        reviewer: ref(r.reviewerId)!,
        open: r.total - r.submitted,
        total: r.total,
        drafts: r.drafts,
        overdueCount: overdue.length,
        overdueSince: overdue[0] ?? null,
        extendedCount: extended.length,
        extendedTo: extended.at(-1) ?? null,
        remindedAt: lastReminded.get(r.reviewerId) ?? null,
        nextDeadline: deadlines.filter((d) => d >= nowStr).sort()[0] ?? null,
      };
    });

  // People whose reviewer left or who never had one
  const participantOf = new Map(f.participants.map((p) => [p.employee_id, p]));
  const needsReviewer = included
    .filter((e) => e.status === "needs_reviewer")
    .map((e) => {
      const p = participantOf.get(e.employeeId);
      return { person: ref(e.employeeId)!, formerReviewer: ref(p?.reviewer_id ?? null), participantId: p?.id ?? null };
    });

  // Managers whose ratings sit far from the company (only meaningful flags)
  const patterns = f.engine.reviewers
    .filter((r) => r.flags.includes("lenient") || r.flags.includes("harsh"))
    .map((r) => ({ reviewer: ref(r.reviewerId)!, flag: (r.flags.includes("lenient") ? "lenient" : "harsh") as Extract<ReviewerFlag, "lenient" | "harsh">, bias: r.bias, n: r.n, mean: r.mean }));

  const performer = (e: EmployeeResult) => ({
    person: ref(e.employeeId)!,
    score: e.finalScore,
    rating: e.rating,
    goalsDone: e.evidence.goalsDone,
    goalsTotal: e.evidence.goalsTotal,
    crossTeam: e.evidence.crossTeam > 0,
    stretch: e.evidence.stretch > 0,
    adjusted: e.rawScore !== null && e.finalScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1,
  });

  return {
    cycle,
    totals: {
      included: included.length,
      reviewed: included.filter(reviewed).length,
      excluded: f.engine.employees.length - included.length,
      notRanked: included.filter((e) => !e.rankable).length,
      overdueReviewers: owing.filter((o) => o.overdueCount > 0).length,
      needsReviewer: needsReviewer.length,
      pendingDecisions: f.engine.pendingDecisions,
    },
    departments: [...depts.values()].sort((a, b) => a.done / a.total - b.done / b.total || a.name.localeCompare(b.name)),
    owing,
    needsReviewer,
    patterns,
    orgMean: f.engine.orgMean,
    distribution: f.engine.distribution,
    high: f.engine.high.slice(0, 4).map(performer),
    low: f.engine.low.slice(0, 4).map(performer),
  };
}
