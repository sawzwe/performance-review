import "server-only";
import { delivery } from "@/features/dashboard/zones";
import { computeCycleFairness } from "@/features/fairness/service";
import { getCurrentCycle } from "@/features/cycles/repo";
import { SENIORITIES } from "@/types/database";
import type { AppRole, Seniority } from "@/types/database";
import type { DbClient } from "@/shared/supabase/server";
import type { Cycle } from "@/features/cycles/repo";
import { listGoals } from "@/features/goals/repo";
import { listCheckIns } from "@/features/check-ins/repo";
import { listCompetencies, listReviews } from "@/features/reviews/repo";
import { summarize } from "./summary";
import { buildReport } from "@/features/reviews/report";
import { compareRows, type Answer } from "@/features/reviews/compare";

export { listPeople, isActive } from "./repo";
import { listPeople, isActive } from "./repo";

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

/* ---------------- Directory ---------------- */
export type CycleStatus = "reviewed" | "missing" | "no_reviewer" | "excluded" | "not_in_cycle";

export type DirectoryRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  title: string;
  department: string | null;
  seniority: Seniority;
  hireDate: string;
  endDate: string | null;
  active: boolean;
  managerId: string | null;
  managerName: string | null;
  reports: number;
  appRole: AppRole | null; // null = no login yet
  cycle: { status: CycleStatus; score: number | null; rating: number | null; newJoiner: boolean; goalsDone: number; goalsTotal: number };
  past: { cycle: string; score: number | null; rating: number | null }[]; // published results, newest first
};

/** Title-based fallback, same rule as the database, for rows saved before seniority existed. */
function seniorityFromTitle(t: string): Seniority {
  if (/\b(head|chief|director|vp|ceo|cto|coo|cfo)\b/i.test(t)) return "head";
  if (/\bmanager\b/i.test(t)) return "manager";
  if (/\b(lead|principal|staff)\b/i.test(t)) return "lead";
  if (/\b(senior|sr)\b/i.test(t)) return "senior";
  if (/\b(junior|jr|intern|associate|assistant)\b/i.test(t)) return "junior";
  return "mid";
}

/** Everyone in the company (HR view), with where they stand in the current cycle and their past results. */
export async function loadDirectory(db: DbClient, today = new Date()) {
  const [emps, depts, profiles, results, cycle] = await Promise.all([
    db.from("employees").select("*, departments(name)").order("full_name"),
    db.from("departments").select("id, name").order("name"),
    db.from("profiles").select("employee_id, role"),
    db.from("results").select("employee_id, final_score, rating, cycles(name, period_end, status)"),
    getCurrentCycle(db),
  ]);
  if (emps.error) throw new Error(emps.error.message);
  const f = cycle ? await computeCycleFairness(db, cycle) : null;

  const rows = (emps.data ?? []) as unknown as (Record<string, unknown> & { id: string; code: string; full_name: string; email: string; title: string; hire_date: string; end_date: string | null; manager_id: string | null; seniority?: string | null; departments: { name: string } | null })[];
  const byId = new Map(rows.map((e) => [e.id, e]));
  const roleOf = new Map((profiles.data ?? []).map((p) => [p.employee_id, p.role as AppRole]));
  const todayStr = today.toISOString().slice(0, 10);

  const directory: DirectoryRow[] = rows.map((e) => {
    const res = f?.engine.employees.find((x) => x.employeeId === e.id);
    const part = f?.participants.find((p) => p.employee_id === e.id);
    let status: CycleStatus = "not_in_cycle";
    if (res) status = res.status === "excluded" ? "excluded" : res.status === "needs_reviewer" ? "no_reviewer" : res.status === "missing_review" ? "missing" : "reviewed";
    const goals = f ? delivery(f.goals.filter((g) => g.employee_id === e.id).map((g) => ({ status: g.status, isStretch: g.is_stretch, crossTeam: g.cross_team }))) : null;
    const score = res?.finalScore ?? null;
    const past = (results.data ?? [])
      .filter((r) => r.employee_id === e.id && (r.cycles as unknown as { status: string } | null)?.status === "published")
      .map((r) => {
        const c = r.cycles as unknown as { name: string; period_end: string };
        return { cycle: c.name, end: c.period_end, score: r.final_score === null ? null : Number(r.final_score), rating: r.rating };
      })
      .sort((a, b) => b.end.localeCompare(a.end))
      .map(({ cycle, score, rating }) => ({ cycle, score, rating }));
    return {
      id: e.id,
      code: e.code,
      name: e.full_name,
      email: e.email,
      title: e.title,
      department: e.departments?.name ?? null,
      seniority: SENIORITIES.includes(e.seniority as Seniority) ? (e.seniority as Seniority) : seniorityFromTitle(e.title),
      hireDate: e.hire_date,
      endDate: e.end_date,
      active: !e.end_date || e.end_date > todayStr,
      managerId: e.manager_id,
      managerName: e.manager_id ? (byId.get(e.manager_id)?.full_name ?? null) : null,
      reports: rows.filter((r) => r.manager_id === e.id && (!r.end_date || r.end_date > todayStr)).length,
      appRole: roleOf.get(e.id) ?? null,
      cycle: {
        status,
        score,
        rating: res?.rating ?? null,
        newJoiner: part?.reason_code === "new_joiner" || (res ? !res.rankable && res.status !== "excluded" : false),
        goalsDone: goals?.done ?? 0,
        goalsTotal: goals?.total ?? 0,
      },
      past,
    };
  });

  return { cycle, rows: directory, departments: (depts.data ?? []).map((d) => ({ id: d.id, name: d.name })) };
}

/** Adds an employee with the next free code (E001, E002, ...). Returns their name. */
export async function addEmployee(
  db: DbClient,
  actor: string,
  input: { fullName: string; email: string; title: string; departmentId: string; managerId: string | null; seniority: Seniority | null; hireDate: string },
) {
  const { data: codes } = await db.from("employees").select("code");
  const next = Math.max(0, ...(codes ?? []).map((c) => Number(c.code.replace(/\D/g, "")) || 0)) + 1;
  const row = {
    code: `E${String(next).padStart(3, "0")}`,
    full_name: input.fullName,
    email: input.email,
    title: input.title,
    department_id: input.departmentId,
    manager_id: input.managerId,
    hire_date: input.hireDate,
    ...(input.seniority ? { seniority: input.seniority } : {}),
  };
  const { data, error } = await db.from("employees").insert(row).select("id").single();
  if (error) {
    if (error.code === "23505") throw new Error("DUPLICATE_EMAIL");
    throw new Error(error.message);
  }
  await db.from("audit_log").insert({ actor_employee_id: actor, action: "employee.added", entity: "employee", entity_id: data.id, details: { name: input.fullName } });
  return input.fullName;
}

/** One person's profile: directory facts, this cycle's goals and check-ins, and their review report. */
export async function loadProfile(db: DbClient, id: string) {
  const dir = await loadDirectory(db);
  const me = dir.rows.find((r) => r.id === id);
  if (!me) return null;
  const cycle = dir.cycle;
  const allResults = await db.from("results").select("employee_id, final_score, rating, cycles(id, name, period_end, status)").then((r) => r.data ?? []);
  const [goals, checkIns, competencies, reviews, deptReviews, participant] = cycle
    ? await Promise.all([
        listGoals(db, cycle.id, id),
        listCheckIns(db, cycle.id, id),
        listCompetencies(db),
        listReviews(db, cycle.id, { employeeId: id }),
        listReviews(db, cycle.id, { kind: "manager" }),
        db.from("participants").select("reviewer_id, secondary_reviewer_id").eq("cycle_id", cycle.id).eq("employee_id", id).maybeSingle().then((r) => r.data),
      ])
    : [[], [], [], [], [], null];

  const self = reviews.find((r) => r.kind === "self");
  const managerReview = reviews.find((r) => r.kind === "manager" && r.reviewer_id === participant?.reviewer_id) ?? reviews.find((r) => r.kind === "manager");
  const submittedScores = (rv: typeof self, key: "competency_id" | "goal_id") =>
    rv?.status === "submitted" ? new Map(rv.scores.filter((x) => x[key]).map((x) => [x[key]!, x.score])) : new Map<string, number>();

  // Department average of manager competency scores, excluding this person.
  const deptPeople = new Set(dir.rows.filter((r) => r.department && r.department === me.department && r.id !== id).map((r) => r.id));
  const team = new Map<string, number>();
  for (const c of competencies) {
    const vals = deptReviews.filter((r) => r.status === "submitted" && deptPeople.has(r.employee_id)).flatMap((r) => r.scores.filter((x) => x.competency_id === c.id).map((x) => x.score));
    if (vals.length) team.set(c.id, vals.reduce((a, b) => a + b, 0) / vals.length);
  }

  const selfGoals = submittedScores(self, "goal_id");
  const mgrGoals = submittedScores(managerReview, "goal_id");
  const report = buildReport({
    competencies: competencies.map((c) => ({ id: c.id, code: c.code })),
    self: submittedScores(self, "competency_id"),
    manager: submittedScores(managerReview, "competency_id"),
    team,
    goals: goals.map((g) => ({ id: g.id, title: g.title, status: g.status, selfScore: selfGoals.get(g.id) ?? null, managerScore: mgrGoals.get(g.id) ?? null })),
  });

  // Growth: every published result in order, with the company average of that cycle for context.
  type C = { id: string; name: string; period_end: string; status: string };
  const byCycle = new Map<string, { cycle: C; scores: number[]; mine: number | null; rating: number | null }>();
  for (const r of allResults) {
    const c = r.cycles as unknown as C | null;
    if (!c || c.status !== "published" || r.final_score === null) continue;
    const e = byCycle.get(c.id) ?? { cycle: c, scores: [], mine: null, rating: null };
    e.scores.push(Number(r.final_score));
    if (r.employee_id === id) {
      e.mine = Number(r.final_score);
      e.rating = r.rating;
    }
    byCycle.set(c.id, e);
  }
  const growth: GrowthPoint[] = [...byCycle.values()]
    .filter((e) => e.mine !== null)
    .sort((a, b) => a.cycle.period_end.localeCompare(b.cycle.period_end))
    .map((e) => ({ cycle: e.cycle.name, end: e.cycle.period_end, score: e.mine!, rating: e.rating, company: Math.round((e.scores.reduce((a, b) => a + b, 0) / e.scores.length) * 100) / 100, current: false }));
  if (cycle && me.cycle.score !== null && !growth.some((g) => g.cycle === cycle.name)) {
    growth.push({ cycle: cycle.name, end: cycle.period_end, score: me.cycle.score, rating: me.cycle.rating, company: null, current: true });
  }

  // Each company competency as the manager scored it, with their note and the department
  // average. Feeds "strengths" and "to work on".
  const mgrNotes = new Map((managerReview?.status === "submitted" ? managerReview.scores : []).filter((x) => x.competency_id).map((x) => [x.competency_id!, x.comment]));
  const competencyView = competencies.map((c) => {
    const axis = report.axes.find((a) => a.code === c.code);
    return {
      code: c.code,
      manager: axis?.manager ?? null,
      team: axis?.team ?? null,
      note: mgrNotes.get(c.id) ?? null,
    };
  });

  // Scores comparison: reviewee, manager and peers on each competency (HR sees every answer).
  const nameOf = (eid: string) => dir.rows.find((r) => r.id === eid)?.name ?? "–";
  const submittedOf = (kind: "self" | "manager" | "peer") =>
    reviews.filter((r) => r.kind === kind && r.status === "submitted" && (kind !== "manager" || r.id === managerReview?.id));
  const answers: (Answer & { code: string })[] = (["self", "manager", "peer"] as const).flatMap((kind) =>
    submittedOf(kind).flatMap((r) =>
      r.scores
        .filter((x) => x.competency_id)
        .map((x) => ({ code: competencies.find((c) => c.id === x.competency_id)?.code ?? "", source: kind, score: x.score, name: nameOf(r.reviewer_id) })),
    ),
  );
  const compare = compareRows(competencies.map((c) => c.code), answers);
  const peerCount = submittedOf("peer").length;
  const peerAssigned = cycle ? await db.from("peer_assignments").select("peer_id", { count: "exact", head: true }).eq("cycle_id", cycle.id).eq("employee_id", id).then((r) => r.count ?? 0) : 0;
  const axes = report.axes.map((a) => ({ ...a, peer: compare.find((r) => r.code === a.code)?.peer ?? null }));

  return {
    cycle,
    person: me,
    growth,
    compare,
    peers: { answered: peerCount, assigned: peerAssigned },
    competencies: competencyView,
    manager: dir.rows.find((r) => r.id === me.managerId) ?? null,
    reports: dir.rows.filter((r) => r.managerId === id && r.active),
    goals: [...goals]
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
      .map((g) => ({ ...g, selfScore: selfGoals.get(g.id) ?? null, managerScore: mgrGoals.get(g.id) ?? null })),
    checkIns: [...checkIns].sort((a, b) => b.held_on.localeCompare(a.held_on)),
    // Same shape as the employee's own one-to-ones, written for an HR reader ("with" their manager).
    oneToOnes: [...checkIns]
      .sort((a, b) => b.held_on.localeCompare(a.held_on))
      .map((c) => ({
        id: c.id,
        heldOn: c.held_on,
        mood: c.mood,
        highlights: c.highlights,
        blockers: c.blockers,
        nextSteps: c.next_steps,
        author: dir.rows.find((r) => r.id === c.author_id)?.name ?? "–",
        role: (c.author_id === me.managerId ? "manager" : "other") as "manager" | "other",
      })),
    review: {
      selfStatus: self?.status ?? null,
      managerStatus: managerReview?.status ?? null,
      potential: managerReview?.status === "submitted" ? (managerReview.potential ?? null) : null,
      reviewerName: managerReview ? (dir.rows.find((r) => r.id === managerReview.reviewer_id)?.name ?? null) : null,
      selfComment: self?.status === "submitted" ? self.overall_comment : null,
      managerComment: managerReview?.status === "submitted" ? managerReview.overall_comment : null,
      ...report,
      axes,
    },
  };
}

/** One point on a person's growth line: a published result, or this cycle's score so far (current). */
export type GrowthPoint = { cycle: string; end: string; score: number; rating: number | null; company: number | null; current: boolean };

/** What a published result stores for the employee (shape differs a little between cycles). */
export type ResultDetails = {
  summary?: string | null;
  overall_comment?: string | null;
  adjusted?: boolean;
  goals?: { title: string; score: number | null; comment: string | null }[];
  competencies?: { code?: string; name: string; score: number | null; comment?: string | null }[];
  learning?: { title: string; format: string; minutes: number }[];
};

/** The employee's own home: this cycle's goals, their self review, and any published results. */
export async function loadMyHome(db: DbClient, employeeId: string) {
  const [cycle, people] = await Promise.all([getCurrentCycle(db), listPeople(db)]);
  const [goals, reviews, participant, results, checkIns, reminder] = cycle
    ? await Promise.all([
        listGoals(db, cycle.id, employeeId),
        listReviews(db, cycle.id, { employeeId, kind: "self" }),
        db.from("participants").select("excluded, reason_code, deadline_override, secondary_reviewer_id").eq("cycle_id", cycle.id).eq("employee_id", employeeId).maybeSingle().then((r) => r.data),
        db.from("results").select("cycle_id, final_score, rating, details, published_at, cycles(name, status, period_start, period_end)").eq("employee_id", employeeId).order("published_at", { ascending: false }).then((r) => r.data ?? []),
        listCheckIns(db, cycle.id, employeeId),
        db.from("reminders").select("sent_by, sent_at").eq("cycle_id", cycle.id).eq("to_employee_id", employeeId).order("sent_at", { ascending: false }).limit(1).maybeSingle().then((r) => r.data),
      ])
    : [[], [], null, [], [], null];
  // Who you work with: so a newcomer knows their team and who they report to.
  const me = people.get(employeeId);
  const managerRow = me?.managerId ? people.get(me.managerId) : undefined;
  const manager = managerRow ? { id: managerRow.id, name: managerRow.fullName, title: managerRow.title, active: isActive(managerRow) } : null;
  const teammates = me?.managerId
    ? [...people.values()].filter((p) => p.managerId === me.managerId && p.id !== employeeId && isActive(p)).map((p) => ({ id: p.id, name: p.fullName })).sort((a, b) => a.name.localeCompare(b.name))
    : [];
  return {
    cycle,
    me: me ? { name: me.fullName, title: me.title, department: me.department } : null,
    manager,
    teammates,
    // The latest nudge from your manager (or HR), shown with the self-review step.
    reminder: reminder ? { by: (reminder.sent_by && people.get(reminder.sent_by)?.fullName) || null, at: reminder.sent_at } : null,
    // Who the meeting was with: people move teams, so say when it was a previous manager.
    checkIns: checkIns.map((c) => ({
      id: c.id,
      heldOn: c.held_on,
      mood: c.mood,
      highlights: c.highlights,
      blockers: c.blockers,
      nextSteps: c.next_steps,
      author: people.get(c.author_id)?.fullName ?? "–",
      role: (c.author_id === employeeId ? "me" : c.author_id === me?.managerId ? "manager" : c.author_id === participant?.secondary_reviewer_id ? "previousManager" : "other") as "me" | "manager" | "previousManager" | "other",
    })),
    inCycle: !!participant && !participant.excluded,
    closedWithoutReview: !!participant?.excluded && participant.reason_code === "not_reviewed",
    deadline: participant?.deadline_override ?? cycle?.review_deadline ?? null,
    selfStatus: (reviews[0]?.status ?? null) as "draft" | "submitted" | null,
    goals: [...goals].sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "")),
    cycleStatus: cycle?.status ?? null,
    results: results.map((r) => ({
      cycleId: r.cycle_id,
      cycle: (r.cycles as unknown as { name: string }).name,
      period: { start: (r.cycles as unknown as { period_start: string }).period_start, end: (r.cycles as unknown as { period_end: string }).period_end },
      rating: r.rating,
      publishedAt: r.published_at,
      details: (r.details ?? {}) as ResultDetails,
    })),
  };
}
