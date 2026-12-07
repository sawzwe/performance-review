import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle, getCycle, rpcError, type Cycle } from "./repo";
import { computeCycleFairness } from "@/features/fairness/service";
import { listPeople, isActive } from "@/features/people/repo";

/*
 * Calibration (the requirement change): before results open, every manager reviews the
 * calibrated ratings across teams and signs off; HR then locks them; only then can results
 * be published, and only published results are visible to employees.
 * The database enforces each step (advance_cycle, RLS); this service adds what needs the
 * fairness engine: the snapshot everyone discusses, and "no HR decision left pending".
 */

/** Write the calibrated ratings everyone discusses (HR, while reviewing or calibrating). */
export async function snapshotCalibration(db: DbClient, cycle: Cycle) {
  const f = await computeCycleFairness(db, cycle);
  const partOf = new Map(f.participants.map((p) => [p.employee_id, p]));
  const rows = f.engine.employees
    .filter((e) => e.status !== "excluded" && e.finalScore !== null)
    .map((e) => ({
      cycle_id: cycle.id,
      employee_id: e.employeeId,
      reviewer_id: partOf.get(e.employeeId)?.reviewer_id ?? null,
      department: f.people.get(e.employeeId)?.department ?? null,
      raw_score: e.rawScore,
      final_score: e.finalScore,
      rating: e.rating,
      rankable: e.rankable,
      adjusted: e.rawScore !== null && e.finalScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1,
      updated_at: new Date().toISOString(),
    }));
  const del = await db.from("calibration_ratings").delete().eq("cycle_id", cycle.id);
  if (del.error) throw new Error(del.error.message);
  if (rows.length) {
    const { error } = await db.from("calibration_ratings").insert(rows);
    if (error) throw new Error(error.message);
  }
  return { rows: rows.length, pending: f.engine.pendingDecisions };
}

export async function startCalibration(db: DbClient, cycleId: string) {
  const cycle = await getCycle(db, cycleId);
  if (!cycle) throw new Error("NOT_FOUND");
  await rpcError(db.rpc("advance_cycle", { p_cycle: cycleId, p_to: "calibrating" }));
  await snapshotCalibration(db, { ...cycle, status: "calibrating" });
}

/** Lock: the database checks every manager signed off; the app checks no HR decision is pending. */
export async function lockCalibration(db: DbClient, cycleId: string) {
  const cycle = await getCycle(db, cycleId);
  if (!cycle) throw new Error("NOT_FOUND");
  const snap = await snapshotCalibration(db, cycle); // lock exactly what is decided now
  if (snap.pending > 0) throw new Error(`PENDING:${snap.pending}`);
  await rpcError(db.rpc("advance_cycle", { p_cycle: cycleId, p_to: "locked" }));
}

export async function moveCycle(db: DbClient, cycleId: string, to: "calibrating" | "reviewing") {
  await rpcError(db.rpc("advance_cycle", { p_cycle: cycleId, p_to: to }));
}

export async function signOff(db: DbClient, cycleId: string, managerId: string, note: string | null) {
  const { error } = await db.from("calibration_signoffs").insert({ cycle_id: cycleId, manager_id: managerId, note });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function withdrawSignOff(db: DbClient, cycleId: string, managerId: string) {
  const { error } = await db.from("calibration_signoffs").delete().eq("cycle_id", cycleId).eq("manager_id", managerId);
  if (error) throw new Error(error.message);
}

export async function demoFill(db: DbClient, cycleId: string) {
  const { data, error } = await db.rpc("demo_fill_missing_reviews", { p_cycle: cycleId });
  if (error) throw new Error(error.message);
  return data ?? 0;
}

export async function demoFillGoals(db: DbClient, cycleId: string) {
  const { data, error } = await db.rpc("demo_fill_goals", { p_cycle: cycleId });
  if (error) throw new Error(error.message);
  return data ?? 0;
}

export async function demoSignOffAll(db: DbClient, cycleId: string) {
  const { data, error } = await db.rpc("demo_sign_off_all", { p_cycle: cycleId });
  if (error) throw new Error(error.message);
  return data ?? 0;
}

type SnapRow = { employee_id: string; reviewer_id: string | null; department: string | null; final_score: number | null; raw_score: number | null; rating: number | null; rankable: boolean; adjusted: boolean };

/**
 * The calibration view. HR sees everyone and every sign-off; a manager sees what the
 * database lets them (other teams, never themselves or fellow managers they don't review).
 */
export async function loadCalibration(db: DbClient, viewerId: string, today = new Date()) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, snap, signoffs, participants] = await Promise.all([
    listPeople(db),
    db.from("calibration_ratings").select("*").eq("cycle_id", cycle.id).then((r) => (r.data ?? []) as SnapRow[]),
    db.from("calibration_signoffs").select("*").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
    db.from("participants").select("employee_id, reviewer_id, secondary_reviewer_id, excluded").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
  ]);
  const name = (id: string | null) => (id ? (people.get(id)?.fullName ?? "–") : "–");

  // Everyone who reviews someone in this cycle and is still here must sign off.
  const managerIds = [...new Set(participants.filter((p) => !p.excluded).flatMap((p) => [p.reviewer_id, p.secondary_reviewer_id]).filter((x): x is string => !!x))]
    .filter((id) => people.get(id) && isActive(people.get(id)!, today));
  const signed = new Map(signoffs.map((s) => [s.manager_id, s]));
  const managers = managerIds
    .map((id) => ({ id, name: name(id), title: people.get(id)!.title, department: people.get(id)!.department, signedAt: signed.get(id)?.signed_at ?? null, note: signed.get(id)?.note ?? null }))
    .sort((a, b) => Number(!!a.signedAt) - Number(!!b.signedAt) || a.name.localeCompare(b.name));

  const rows = snap
    .map((r) => ({ id: r.employee_id, name: name(r.employee_id), title: people.get(r.employee_id)?.title ?? "", department: r.department, reviewer: name(r.reviewer_id), reviewerId: r.reviewer_id, score: r.final_score === null ? null : Number(r.final_score), raw: r.raw_score === null ? null : Number(r.raw_score), rating: r.rating, rankable: r.rankable, adjusted: r.adjusted }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.name.localeCompare(b.name));

  // Average calibrated score per department: the "is the standard aligned?" view.
  const depts = [...new Set(rows.map((r) => r.department ?? "–"))].sort().map((d) => {
    const inD = rows.filter((r) => (r.department ?? "–") === d && r.score !== null);
    const byRating = [5, 4, 3, 2, 1].map((n) => inD.filter((r) => r.rating === n).length);
    return { name: d, n: inD.length, avg: inD.length ? inD.reduce((a, r) => a + (r.score ?? 0), 0) / inD.length : null, byRating };
  });

  return {
    cycle,
    rows,
    depts,
    managers,
    signedCount: managers.filter((m) => m.signedAt).length,
    // A manager can read every sign-off but not every participant row, so they get the count only.
    allSignOffs: signoffs.length,
    isReviewer: managerIds.includes(viewerId),
    mySignOff: signed.get(viewerId) ?? null,
  };
}
