import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { audit, getCurrentCycle, insertReminder, listParticipants, listReminders } from "@/features/cycles/repo";
import { listPeople, isActive } from "@/features/people/repo";
import { listCompetencies, listReviews } from "./repo";
import { listGoals } from "@/features/goals/repo";
import type { ReviewKind } from "@/types/database";

export { listReviews } from "./repo";

export type BoardStatus = "awaiting" | "collected" | "completed" | "excluded";
type Who = { id: string; name: string; role: "self" | "manager" };

export type BoardRow = {
  participantId: string;
  person: { id: string; name: string; title: string; department: string | null };
  reviewer: { id: string; name: string; active: boolean } | null;
  submitted: Who[];
  pending: Who[];
  drafts: Who[];
  status: BoardStatus;
  needsReviewer: boolean;
  deadline: string;
  extended: boolean;
  overdueDays: number;
  remindedAt: string | null;
  note: string | null;
};

/**
 * The reviews board for the current cycle (HR): one row per person, who has responded,
 * who is still pending, and where the review stands. Mirrors how review tools show
 * "awaiting responses / all responses collected / completed".
 */
export async function loadReviewsBoard(db: DbClient, today = new Date()) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, participants, reviews, reminders] = await Promise.all([listPeople(db), listParticipants(db, cycle.id), listReviews(db, cycle.id), listReminders(db, cycle.id)]);
  const todayStr = today.toISOString().slice(0, 10);
  const lastReminded = new Map<string, string>();
  for (const r of reminders) if (!lastReminded.has(r.to_employee_id)) lastReminded.set(r.to_employee_id, r.sent_at);

  const rows: BoardRow[] = participants
    .filter((p) => people.get(p.employee_id))
    .map((p) => {
      const person = people.get(p.employee_id)!;
      const reviewer = p.reviewer_id ? people.get(p.reviewer_id) : undefined;
      const reviewerActive = reviewer ? isActive(reviewer, today) : false;
      const self = reviews.find((r) => r.kind === "self" && r.employee_id === p.employee_id);
      const mgr = reviews.find((r) => r.kind === "manager" && r.employee_id === p.employee_id && r.reviewer_id === p.reviewer_id);
      const meWho: Who = { id: person.id, name: person.fullName, role: "self" };
      const revWho: Who | null = reviewer && reviewerActive ? { id: reviewer.id, name: reviewer.fullName, role: "manager" } : null;

      const submitted: Who[] = [];
      const pending: Who[] = [];
      const drafts: Who[] = [];
      (self?.status === "submitted" ? submitted : pending).push(meWho);
      if (self?.status === "draft") drafts.push(meWho);
      if (revWho) {
        (mgr?.status === "submitted" ? submitted : pending).push(revWho);
        if (mgr?.status === "draft") drafts.push(revWho);
      }

      const needsReviewer = !revWho;
      const deadline = p.deadline_override ?? cycle.review_deadline;
      const done = pending.length === 0 && !needsReviewer;
      const status: BoardStatus = p.excluded ? "excluded" : cycle.status === "published" ? "completed" : done ? "collected" : "awaiting";
      return {
        participantId: p.id,
        person: { id: person.id, name: person.fullName, title: person.title, department: person.department },
        reviewer: reviewer ? { id: reviewer.id, name: reviewer.fullName, active: reviewerActive } : null,
        submitted,
        pending: status === "awaiting" ? pending : [],
        drafts,
        status,
        needsReviewer: needsReviewer && !p.excluded,
        deadline,
        extended: !!p.deadline_override && p.deadline_override > cycle.review_deadline,
        overdueDays: status === "awaiting" && deadline < todayStr ? Math.round((new Date(todayStr).getTime() - new Date(deadline).getTime()) / 86_400_000) : 0,
        remindedAt: revWho ? (lastReminded.get(revWho.id) ?? null) : null,
        note: p.note,
      };
    })
    .sort((a, b) => b.overdueDays - a.overdueDays || Number(b.needsReviewer) - Number(a.needsReviewer) || a.person.name.localeCompare(b.person.name));

  const managers = [...people.values()]
    .filter((p) => isActive(p, today) && (participants.some((x) => x.reviewer_id === p.id) || [...people.values()].some((e) => e.managerId === p.id)))
    .map((p) => ({ id: p.id, name: p.fullName, title: p.title }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { cycle, rows, managers, today: todayStr };
}

/* ---------------- Manager queue and review forms ---------------- */


/** People this manager reviews in the current cycle, with where each review stands. */
export async function loadTeamQueue(db: DbClient, reviewerId: string, today = new Date()) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, participants, reviews, checkIns] = await Promise.all([
    listPeople(db),
    listParticipants(db, cycle.id),
    listReviews(db, cycle.id),
    db.from("check_ins").select("employee_id, held_on").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
  ]);
  // Reminders this manager already sent this cycle (the database shows a manager only their own).
  const sent = await db.from("reminders").select("to_employee_id, sent_at").eq("cycle_id", cycle.id).eq("sent_by", reviewerId).order("sent_at", { ascending: false }).then((r) => r.data ?? []);
  const todayStr = today.toISOString().slice(0, 10);
  const rows = participants
    .filter((p) => !p.excluded && (p.reviewer_id === reviewerId || p.secondary_reviewer_id === reviewerId) && people.get(p.employee_id))
    .map((p) => {
      const person = people.get(p.employee_id)!;
      const mine = reviews.find((r) => r.kind === "manager" && r.employee_id === p.employee_id && r.reviewer_id === reviewerId);
      const self = reviews.find((r) => r.kind === "self" && r.employee_id === p.employee_id);
      const deadline = p.deadline_override ?? cycle.review_deadline;
      return {
        person: { id: person.id, name: person.fullName, title: person.title, department: person.department },
        oneToOnes: checkIns.filter((c) => c.employee_id === p.employee_id).map((c) => c.held_on),
        remindedAt: sent.find((s) => s.to_employee_id === p.employee_id)?.sent_at ?? null,
        mine: (mine?.status ?? null) as "draft" | "submitted" | null,
        selfIn: self?.status === "submitted",
        previousManager: p.secondary_reviewer_id === reviewerId && p.reviewer_id !== reviewerId,
        months: p.secondary_reviewer_id === reviewerId ? p.secondary_months : 12 - (p.secondary_months ?? 0),
        deadline,
        overdueDays: mine?.status !== "submitted" && deadline < todayStr ? Math.round((new Date(todayStr).getTime() - new Date(deadline).getTime()) / 86_400_000) : 0,
      };
    })
    .sort((a, b) => Number(a.mine === "submitted") - Number(b.mine === "submitted") || b.overdueDays - a.overdueDays || a.person.name.localeCompare(b.person.name));
  const { data: pattern } = await db.rpc("my_rating_pattern", { p_cycle: cycle.id });
  return { cycle, rows, pattern: pattern?.[0] ?? null };
}

/**
 * Everything a review form needs: the goals and competencies to score, the viewer's own
 * review so far, and (for a manager) the employee's submitted self review to show alongside.
 */
export async function loadReviewForm(db: DbClient, opts: { employeeId: string; viewerId: string; kind: ReviewKind }) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, participants, goals, competencies, reviews] = await Promise.all([
    listPeople(db),
    listParticipants(db, cycle.id),
    listGoals(db, cycle.id, opts.employeeId, { agreedOnly: true }),
    listCompetencies(db),
    listReviews(db, cycle.id, { employeeId: opts.employeeId }),
  ]);
  const person = people.get(opts.employeeId);
  const part = participants.find((p) => p.employee_id === opts.employeeId);
  if (!person || !part) return null;
  const allowed = opts.kind === "self" ? opts.employeeId === opts.viewerId : part.reviewer_id === opts.viewerId || part.secondary_reviewer_id === opts.viewerId;
  if (!allowed) return null;

  const mine = reviews.find((r) => r.kind === opts.kind && r.reviewer_id === opts.viewerId) ?? null;
  const self = opts.kind === "manager" ? (reviews.find((r) => r.kind === "self" && r.status === "submitted") ?? null) : null;
  const byItem = (rv: typeof mine) => new Map((rv?.scores ?? []).map((s) => [(s.goal_id ?? s.competency_id)!, { score: s.score, comment: s.comment }]));

  return {
    cycle,
    person: { id: person.id, name: person.fullName, title: person.title, department: person.department },
    kind: opts.kind,
    status: (mine?.status ?? null) as "draft" | "submitted" | null,
    editable: cycle.status === "reviewing" && mine?.status !== "submitted" && !part.excluded,
    deadline: part.deadline_override ?? cycle.review_deadline,
    overall: mine?.overall_comment ?? "",
    mine: Object.fromEntries(byItem(mine)),
    self: self ? Object.fromEntries(byItem(self)) : null,
    selfOverall: self?.overall_comment ?? null,
    goals: [...goals]
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
      .map((g) => ({ id: g.id, title: g.title, metric: g.metric, status: g.status, due: g.due_date, done: g.completed_at, priority: g.priority, stretch: g.is_stretch, crossTeam: g.cross_team, lateReason: g.late_reason, progress: g.progress })),
    competencies: competencies.map((c) => ({ id: c.id, code: c.code, description: c.description })),
  };
}

export type ReviewFormData = NonNullable<Awaited<ReturnType<typeof loadReviewForm>>>;

/**
 * A manager nudges people on their team to do their self review. The database only
 * accepts reminders from the person's reviewer or manager, sent as themselves.
 */
export async function remindTeam(db: DbClient, managerId: string, cycleId: string, employeeIds: string[], message: string) {
  for (const id of employeeIds) {
    await insertReminder(db, { cycle_id: cycleId, to_employee_id: id, message, sent_by: managerId });
    await audit(db, managerId, "reminder.sent", "employee", id, { message, kind: "self_review" });
  }
  return employeeIds.length;
}
