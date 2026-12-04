import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import { getCurrentCycle, listParticipants } from "@/features/cycles/repo";
import { listPeople } from "@/features/people/repo";
export { listGoals } from "./repo";

/**
 * Goals waiting for this manager: proposed by people they review this cycle, or by
 * their direct reports. Oldest first, so nobody waits longest.
 */
export async function loadGoalsToAgree(db: DbClient, managerId: string) {
  const cycle = await getCurrentCycle(db);
  if (!cycle) return [];
  const [people, participants] = await Promise.all([listPeople(db), listParticipants(db, cycle.id)]);
  const team = new Set([
    ...participants.filter((p) => p.reviewer_id === managerId || p.secondary_reviewer_id === managerId).map((p) => p.employee_id),
    ...[...people.values()].filter((p) => p.managerId === managerId).map((p) => p.id),
  ]);
  team.delete(managerId);
  if (team.size === 0) return [];
  const { data } = await db
    .from("goals")
    .select("id, employee_id, title, metric, priority, due_date, is_stretch, cross_team, updated_at")
    .eq("cycle_id", cycle.id)
    .eq("approval", "proposed")
    .in("employee_id", [...team])
    .order("updated_at", { ascending: true });
  return (data ?? []).map((g) => ({ ...g, person: { id: g.employee_id, name: people.get(g.employee_id)?.fullName ?? "–", title: people.get(g.employee_id)?.title ?? "" } }));
}
