import "server-only";
import { cache } from "react";
import { createClient, type DbClient } from "@/shared/supabase/server";
import { getCurrentCycle, listParticipants } from "./repo";
import { listPeople, isActive } from "@/features/people/repo";
import { computeCycleFairness } from "@/features/fairness/service";

/**
 * Where the current review cycle stands, for the sidebar badge and the step bar.
 * "Missing" uses the same rule as the fairness engine: a person counts until their
 * active reviewer has submitted a manager review (or they have no active reviewer).
 * Managers only see their own team's rows (RLS), so their counts are about their team.
 */
export async function loadCycleProgress(db: DbClient, viewerId: string, today = new Date()) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return null;
  const [people, participants, reviews, signoffs] = await Promise.all([
    listPeople(db),
    listParticipants(db, cycle.id),
    db.from("reviews").select("employee_id, reviewer_id, kind, status").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
    db.from("calibration_signoffs").select("manager_id").eq("cycle_id", cycle.id).then((r) => r.data ?? []),
  ]);
  const submitted = new Set(reviews.filter((r) => r.kind === "manager" && r.status === "submitted").map((r) => `${r.employee_id}:${r.reviewer_id}`));
  const active = (id: string | null): id is string => !!id && !!people.get(id) && isActive(people.get(id)!, today);
  const included = participants.filter((p) => !p.excluded && people.get(p.employee_id));

  const missing = included.filter((p) => !active(p.reviewer_id) || !submitted.has(`${p.employee_id}:${p.reviewer_id}`)).length;
  const mine = included.filter((p) => p.reviewer_id === viewerId || p.secondary_reviewer_id === viewerId);
  const myLeft = mine.filter((p) => !submitted.has(`${p.employee_id}:${viewerId}`)).length;
  // Goals waiting for this person to agree (people they review, or their direct reports).
  const team = new Set([...mine.map((p) => p.employee_id), ...[...people.values()].filter((e) => e.managerId === viewerId).map((e) => e.id)]);
  team.delete(viewerId);
  const goalsToAgree = team.size
    ? ((await db.from("goals").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id).eq("approval", "proposed").in("employee_id", [...team])).count ?? 0)
    : 0;
  const signers = new Set(included.flatMap((p) => [p.reviewer_id, p.secondary_reviewer_id]).filter(active));

  return {
    cycle,
    missing,
    included: included.length,
    myReviews: mine.length,
    myLeft,
    goalsToAgree,
    signers: signers.size,
    signed: signoffs.filter((s) => signers.has(s.manager_id)).length,
    iSigned: signoffs.some((s) => s.manager_id === viewerId),
  };
}

/** Same as above, once per request: the sidebar and the page both ask. */
export const getCycleProgress = cache(async (viewerId: string) => loadCycleProgress(await createClient(), viewerId));

/** Score changes still waiting for an HR decision (runs the fairness engine; HR pages only). */
export const getPendingDecisions = cache(async () => {
  const db = await createClient();
  const cycle = await getCurrentCycle(db);
  if (!cycle || !["reviewing", "calibrating"].includes(cycle.status)) return 0;
  return (await computeCycleFairness(db, cycle)).engine.pendingDecisions;
});

/** Which page "Review cycle" opens on: the step the cycle is at. */
export function cycleHref(status: string | undefined, hr: boolean) {
  const calibrating = status === "calibrating" || status === "locked" || status === "published";
  if (hr) return calibrating ? "/hr/calibration" : "/hr/reviews";
  return calibrating ? "/team/calibration" : "/team";
}
