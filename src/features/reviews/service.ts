import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { audit, getCurrentCycle, insertReminder, listCycles, listParticipants, listReminders } from "@/features/cycles/repo";
import { listPeople, isActive } from "@/features/people/repo";
import { createReview, listCompetencies, listReviews, submitReview, updateReviewComment } from "./repo";
import { listGoals } from "@/features/goals/repo";
import type { ReviewKind } from "@/types/database";
import { today } from "@/shared/format";
import { heatmap, participation } from "@/features/cycles/insights";

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

export { listReviews } from "./repo";

/**
 * One status per person, about the only review that gives a rating (the manager's):
 *   waiting   - no manager review yet (late, or no reviewer). Blocks calibration.
 *   ready     - manager review in. A missing self review doesn't matter here.
 *   closed    - HR closed them without a review: no rating this cycle.
 *   excluded  - not reviewed in this cycle at all (e.g. resigned).
 *   completed - results published.
 */
export type BoardStatus = "upcoming" | "waiting" | "ready" | "closed" | "excluded" | "completed";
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
  /** Reviewed, but kept out of rankings (new joiner, long leave...). */
  rankable: boolean;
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
      const managerIn = !needsReviewer && mgr?.status === "submitted";
      const status: BoardStatus =
        p.excluded && p.reason_code === "not_reviewed" ? "closed" : p.excluded ? "excluded" : cycle.status === "draft" || cycle.status === "active" ? "upcoming" : cycle.status === "published" ? "completed" : managerIn ? "ready" : "waiting";
      return {
        participantId: p.id,
        person: { id: person.id, name: person.fullName, title: person.title, department: person.department },
        reviewer: reviewer ? { id: reviewer.id, name: reviewer.fullName, active: reviewerActive } : null,
        submitted,
        pending: status === "waiting" || status === "ready" ? pending : [],
        drafts,
        status,
        needsReviewer: needsReviewer && !p.excluded,
        deadline,
        extended: !!p.deadline_override && p.deadline_override > cycle.review_deadline,
        overdueDays: status === "waiting" && deadline < todayStr ? Math.round((new Date(todayStr).getTime() - new Date(deadline).getTime()) / 86_400_000) : 0,
        remindedAt: revWho ? (lastReminded.get(revWho.id) ?? null) : null,
        note: p.note,
        rankable: p.rankable,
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
  // A peer can't read a teammate's participant row (row-level security), and doesn't need
  // it: peer access is checked against peer_assignments below.
  if (!person || (!part && opts.kind !== "peer")) return null;
  // Peers: only the people assigned to review this person (RLS shows you only your own pairs).
  const isPeer =
    opts.kind === "peer" &&
    (await db.from("peer_assignments").select("peer_id").eq("cycle_id", cycle.id).eq("employee_id", opts.employeeId).eq("peer_id", opts.viewerId).maybeSingle()).data !== null;
  const allowed =
    opts.kind === "self" ? opts.employeeId === opts.viewerId : opts.kind === "peer" ? isPeer : !!part && (part.reviewer_id === opts.viewerId || part.secondary_reviewer_id === opts.viewerId);
  if (!allowed) return null;

  const mine = reviews.find((r) => r.kind === opts.kind && r.reviewer_id === opts.viewerId) ?? null;
  const self = opts.kind === "manager" ? (reviews.find((r) => r.kind === "self" && r.status === "submitted") ?? null) : null;
  // Managers wait for the self review until the self-review deadline (then they can go ahead).
  const selfDeadline = cycle.self_deadline ?? addDays(cycle.review_deadline, -7);
  const waitForSelf = opts.kind === "manager" && !self && today() <= selfDeadline ? selfDeadline : null;
  // Managers see the anonymous peer average per competency (only once 2+ peers answered).
  const peerRows = opts.kind === "manager" ? ((await db.rpc("peer_summary", { p_cycle: cycle.id, p_employee: opts.employeeId })).data ?? []) : [];
  const peers = Object.fromEntries(peerRows.map((r) => [r.competency_id, { avg: Number(r.avg_score), n: r.answers }]));

  // Evidence for rating potential (manager only): past results, this year's goals,
  // learning, and what peers see. Facts, so the call isn't made on gut feeling.
  const evidence =
    opts.kind === "manager"
      ? await (async () => {
          const history = ((await db.rpc("person_history", { p_employee: opts.employeeId })).data ?? []).map((h) => ({ cycle: h.cycle_name, score: Number(h.final_score) }));
          const lrn = competencies.find((c) => c.code === "LRN");
          const peerAvgs = Object.values(peers).map((p) => p.avg);
          return {
            history,
            goals: {
              done: goals.filter((g) => g.status === "done").length,
              total: goals.length,
              stretch: goals.some((g) => g.is_stretch && g.status === "done") ? ("done" as const) : goals.some((g) => g.is_stretch) ? ("taken" as const) : null,
              crossTeam: goals.filter((g) => g.cross_team).length,
            },
            learning: { self: lrn && self ? (self.scores.find((x) => x.competency_id === lrn.id)?.score ?? null) : null, peers: lrn ? (peers[lrn.id]?.avg ?? null) : null },
            peers: peerAvgs.length ? Math.round((peerAvgs.reduce((a, b) => a + b, 0) / peerAvgs.length) * 10) / 10 : null,
          };
        })()
      : null;
  const byItem = (rv: typeof mine) => new Map((rv?.scores ?? []).map((s) => [(s.goal_id ?? s.competency_id)!, { score: s.score, comment: s.comment }]));

  return {
    cycle,
    person: { id: person.id, name: person.fullName, title: person.title, department: person.department },
    kind: opts.kind,
    status: (mine?.status ?? null) as "draft" | "submitted" | null,
    editable: cycle.status === "reviewing" && mine?.status !== "submitted" && !part?.excluded,
    deadline: part?.deadline_override ?? cycle.review_deadline,
    overall: mine?.overall_comment ?? "",
    mine: Object.fromEntries(byItem(mine)),
    self: self ? Object.fromEntries(byItem(self)) : null,
    selfOverall: self?.overall_comment ?? null,
    waitForSelf,
    peers,
    evidence,
    potential: mine?.potential ?? null,
    // Peers rate how someone works (competencies), not their goals.
    goals: (opts.kind === "peer" ? [] : [...goals])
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

/**
 * The peer reviews I've been asked to write this cycle: who, and how far I am with each.
 * Teammates are picked automatically when reviews start (up to 3 per person).
 */
export async function loadMyPeerReviews(db: DbClient, viewerId: string) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [pairs, people, mine] = await Promise.all([
    db.from("peer_assignments").select("employee_id").eq("cycle_id", cycle.id).eq("peer_id", viewerId).then((r) => r.data ?? []),
    listPeople(db),
    listReviews(db, cycle.id, { kind: "peer", reviewerId: viewerId }),
  ]);
  const items = pairs
    .map((p) => {
      const person = people.get(p.employee_id);
      const r = mine.find((x) => x.employee_id === p.employee_id);
      return person ? { id: person.id, name: person.fullName, title: person.title, status: (r?.status ?? "none") as "none" | "draft" | "submitted" } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => (a.status === "submitted" ? 1 : 0) - (b.status === "submitted" ? 1 : 0) || a.name.localeCompare(b.name));
  return { cycle, open: cycle.status === "reviewing", deadline: cycle.review_deadline, items };
}

/**
 * HR's view of the cycle as a whole: who still owes reviews (participation, per reviewer)
 * and how each person was scored by each source (heatmap, per reviewee).
 */
export async function loadCycleInsights(db: DbClient) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, participants, reviews, pairs, reminders, competencies, upward] = await Promise.all([
    listPeople(db),
    listParticipants(db, cycle.id),
    listReviews(db, cycle.id),
    db.from("peer_assignments").select("employee_id, peer_id").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
    listReminders(db, cycle.id),
    listCompetencies(db),
    db.rpc("upward_progress", { p_cycle: cycle.id }).then((r) => r.data ?? []),
  ]);
  const compIds = new Set(competencies.map((c) => c.id));
  const parts = participants.map((p) => ({ employeeId: p.employee_id, reviewerId: p.reviewer_id, excluded: p.excluded }));
  const revs = reviews.map((r) => ({
    employeeId: r.employee_id,
    reviewerId: r.reviewer_id,
    kind: r.kind,
    status: r.status,
    // Competencies only, so every source is compared on the same questions.
    scores: r.scores.filter((s) => s.competency_id && compIds.has(s.competency_id)).map((s) => s.score),
  }));
  const who = (id: string) => {
    const p = people.get(id);
    return { id, name: p?.fullName ?? "–", title: p?.title ?? "", department: p?.department ?? null };
  };
  const reminded = new Map<string, string>();
  for (const r of reminders) if (!reminded.has(r.to_employee_id)) reminded.set(r.to_employee_id, r.sent_at);

  const part = participation(parts, pairs.map((x) => ({ employeeId: x.employee_id, peerId: x.peer_id })), revs, upward.map((u) => ({ reviewerId: u.reviewer_id, done: u.done })));
  const heat = heatmap(parts, revs);
  return {
    cycle,
    open: cycle.status === "reviewing",
    participation: {
      rows: part.rows
        .map((r) => ({ ...r, person: who(r.id), remindedAt: reminded.get(r.id) ?? null }))
        .sort((a, b) => a.pct - b.pct || b.total - a.total || a.person.name.localeCompare(b.person.name)),
      totals: part.totals,
    },
    heatmap: heat.map((r) => ({ ...r, person: who(r.id) })).sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || a.person.name.localeCompare(b.person.name)),
    departments: [...new Set([...people.values()].map((p) => p.department).filter(Boolean) as string[])].sort(),
  };
}

/**
 * Upward review: me reviewing my own manager. Returns who that is, how far I am, and my
 * answers so far (only I can read them). Null when I have no manager or reviews aren't open.
 */
export async function loadMyUpward(db: DbClient, viewerId: string) {
  const cycle = await getCurrentCycle(db);
  if (!cycle || cycle.status !== "reviewing") return null;
  const people = await listPeople(db);
  const me = people.get(viewerId);
  const manager = me?.managerId ? people.get(me.managerId) : null;
  if (!manager || !isActive(manager)) return null;
  const mine = (await listReviews(db, cycle.id, { kind: "upward", reviewerId: viewerId })).find((r) => r.employee_id === manager.id) ?? null;
  const answers = mine ? ((await db.from("upward_answers").select("item, score, comment").eq("review_id", mine.id)).data ?? []) : [];
  return {
    cycle,
    manager: { id: manager.id, name: manager.fullName, title: manager.title },
    status: (mine?.status ?? "none") as "none" | "draft" | "submitted",
    overall: mine?.overall_comment ?? "",
    answers: Object.fromEntries(answers.map((a) => [a.item, { score: a.score, comment: a.comment }])) as Record<string, { score: number; comment: string | null }>,
    deadline: cycle.review_deadline,
  };
}

/** Save (and optionally submit) my upward review. The database keeps it anonymous. */
export async function saveUpward(db: DbClient, viewerId: string, input: { cycleId: string; managerId: string; overall: string | null; answers: { item: string; score: number; comment: string | null }[]; submit: boolean }) {
  const existing = (await listReviews(db, input.cycleId, { kind: "upward", reviewerId: viewerId })).find((r) => r.employee_id === input.managerId);
  if (existing?.status === "submitted") throw new Error("This review is already submitted and locked");
  const reviewId = existing?.id ?? (await createReview(db, { cycle_id: input.cycleId, employee_id: input.managerId, reviewer_id: viewerId, kind: "upward" }));
  await updateReviewComment(db, reviewId, input.overall);
  const del = await db.from("upward_answers").delete().eq("review_id", reviewId);
  if (del.error) throw new Error(del.error.message);
  if (input.answers.length) {
    const { error } = await db.from("upward_answers").insert(input.answers.map((a) => ({ review_id: reviewId, ...a })));
    if (error) throw new Error(error.message);
  }
  if (input.submit) await submitReview(db, reviewId);
}

/** A manager's leadership averages from their reports (HR any time; the manager after publish). */
/**
 * The most useful upward-review picture for a manager: this cycle if enough reports have
 * answered, otherwise the latest published cycle that has enough. HR can see the live
 * cycle; a manager only ever gets published cycles (the database decides).
 */
export async function loadLatestLeadership(db: DbClient, managerId: string) {
  const cycles = (await listCycles(db)).filter((c) => c.status !== "draft" && c.status !== "active");
  let fallback: (NonNullable<Awaited<ReturnType<typeof loadLeadership>>> & { cycleName: string }) | null = null;
  for (const c of cycles) {
    const l = await loadLeadership(db, c.id, managerId);
    if (!l || l.total === 0) continue;
    if (l.enough) return { ...l, cycleName: c.name };
    fallback ??= { ...l, cycleName: c.name };
  }
  return fallback;
}

export async function loadLeadership(db: DbClient, cycleId: string, managerId: string) {
  const rows = (await db.rpc("upward_summary", { p_cycle: cycleId, p_manager: managerId })).data ?? [];
  if (!rows.length) return null; // not allowed to see it
  const answers = rows[0].answers;
  const total = rows[0].total;
  const items = rows.filter((r) => r.item).map((r) => ({ item: r.item!, avg: Number(r.avg_score) }));
  return { answers, total, items, enough: items.length > 0 };
}
