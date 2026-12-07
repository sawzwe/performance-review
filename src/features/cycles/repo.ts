import "server-only";
import { cache } from "react";
import type { DbClient } from "@/shared/supabase/server";
import type { CycleStatus, Tables } from "@/types/database";

export type Cycle = Tables<"cycles">;
export type Participant = Tables<"participants">;

/**
 * Read once per page render: the sidebar, the step bar and the page all ask for the
 * cycle, and each extra round trip to the database is time the user waits.
 * (React cache is per request; server actions always read fresh.)
 */
export const listCycles = cache(async (db: DbClient): Promise<Cycle[]> => {
  const { data, error } = await db.from("cycles").select("*").order("period_end", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export async function getCycle(db: DbClient, id: string): Promise<Cycle | null> {
  const { data } = await db.from("cycles").select("*").eq("id", id).maybeSingle();
  return data;
}

/** The cycle people are working in now: the latest one that is not published, else the latest. */
export async function getCurrentCycle(db: DbClient): Promise<Cycle | null> {
  const cycles = await listCycles(db);
  return cycles.find((c) => c.status !== "published" && c.status !== "draft") ?? cycles.find((c) => c.status === "draft") ?? cycles[0] ?? null;
}

export async function listTransitions(db: DbClient, from: CycleStatus) {
  const { data, error } = await db.from("cycle_transitions").select("*").eq("from_status", from);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export const listParticipants = cache(async (db: DbClient, cycleId: string): Promise<Participant[]> => {
  const { data, error } = await db.from("participants").select("*").eq("cycle_id", cycleId);
  if (error) throw new Error(error.message);
  return data ?? [];
});

export async function updateParticipant(db: DbClient, id: string, patch: Partial<Participant>) {
  const { error, count } = await db.from("participants").update(patch, { count: "exact" }).eq("id", id);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("Not allowed or not found");
}

export async function listReminders(db: DbClient, cycleId: string) {
  const { data } = await db.from("reminders").select("*").eq("cycle_id", cycleId).order("sent_at", { ascending: false });
  return data ?? [];
}

export async function insertReminder(db: DbClient, row: { cycle_id: string; to_employee_id: string; message: string; sent_by: string }) {
  const { error } = await db.from("reminders").insert(row);
  if (error) throw new Error(error.message);
}

export async function audit(db: DbClient, actor: string, action: string, entity: string, entityId: string | null, details: Record<string, unknown> = {}) {
  await db.from("audit_log").insert({ actor_employee_id: actor, action, entity, entity_id: entityId, details: details as never });
}

export async function listAudit(db: DbClient, limit = 12) {
  const { data } = await db.from("audit_log").select("*").order("at", { ascending: false }).limit(limit);
  return data ?? [];
}

export async function rpcError(p: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await p;
  if (error) throw new Error(error.message);
}
