import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { Tables } from "@/types/database";

export type CheckIn = Tables<"check_ins">;

export async function listCheckIns(db: DbClient, cycleId: string, employeeId?: string): Promise<CheckIn[]> {
  let q = db.from("check_ins").select("*").eq("cycle_id", cycleId);
  if (employeeId) q = q.eq("employee_id", employeeId);
  const { data, error } = await q.order("held_on", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function insertCheckIn(db: DbClient, row: Omit<CheckIn, "id" | "created_at">) {
  const { error } = await db.from("check_ins").insert(row);
  if (error) throw new Error(error.message);
}
