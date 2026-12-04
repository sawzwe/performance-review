import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { Tables } from "@/types/database";

export type Goal = Tables<"goals">;

/** `agreedOnly`: just the goals the manager agreed. Only those are scored in the review. */
export async function listGoals(db: DbClient, cycleId: string, employeeId?: string, opts: { agreedOnly?: boolean } = {}): Promise<Goal[]> {
  let q = db.from("goals").select("*").eq("cycle_id", cycleId);
  if (employeeId) q = q.eq("employee_id", employeeId);
  if (opts.agreedOnly) q = q.eq("approval", "agreed");
  const { data, error } = await q.order("due_date", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getGoal(db: DbClient, id: string): Promise<Goal | null> {
  const { data } = await db.from("goals").select("*").eq("id", id).maybeSingle();
  return data;
}

export async function updateGoal(db: DbClient, id: string, patch: Partial<Goal>) {
  const { error, count } = await db.from("goals").update({ ...patch, updated_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("You can't edit this goal now");
}

export async function insertGoal(db: DbClient, row: Omit<Partial<Goal>, "id"> & { cycle_id: string; employee_id: string; title: string; weight: number }) {
  const { error } = await db.from("goals").insert(row);
  if (error) throw new Error(error.message);
}
