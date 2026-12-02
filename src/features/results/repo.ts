import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { Tables } from "@/types/database";

export type Result = Tables<"results">;

export async function listResultsFor(db: DbClient, employeeId: string) {
  const { data, error } = await db.from("results").select("*, cycles(name, period_end, status)").eq("employee_id", employeeId).order("published_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(({ cycles, ...r }) => ({ ...r, cycle: cycles as unknown as { name: string; period_end: string; status: string } }));
}

export async function listExplanationRequests(db: DbClient, employeeId?: string) {
  let q = db.from("explanation_requests").select("*").order("created_at", { ascending: false });
  if (employeeId) q = q.eq("employee_id", employeeId);
  const { data } = await q;
  return data ?? [];
}

export async function insertExplanationRequest(db: DbClient, row: { cycle_id: string; employee_id: string; question: string }) {
  const { error } = await db.from("explanation_requests").insert(row);
  if (error) throw new Error(error.message);
}
