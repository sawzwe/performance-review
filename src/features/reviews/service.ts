import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle, listParticipants, listReminders } from "@/features/cycles/repo";
import { listPeople, isActive } from "@/features/people/repo";
import { listReviews } from "./repo";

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
