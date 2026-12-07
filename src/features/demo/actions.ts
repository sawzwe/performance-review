"use server";

import { redirect } from "next/navigation";
import { env } from "@/shared/config/env";
import { createClient } from "@/shared/supabase/server";
import type { ActionResult } from "@/shared/ui/forms";
import { DEMO_ACCOUNT } from "@/features/auth/demo";
import * as cycles from "@/features/cycles/service";
import * as calibration from "@/features/cycles/calibration.service";
import type { Skip } from "./guide";

/** After a skip it's HR's turn, on this page. */
const NEXT: Record<Skip, string> = { goals: "/hr/reviews", reviews: "/hr/fairness", signoffs: "/hr/calibration" };

/** The demo shortcuts are HR-only in the database, so a skip or reset continues as HR. */
async function signInAsHr() {
  const db = await createClient();
  await db.auth.signOut({ scope: "local" });
  const { error } = await db.auth.signInWithPassword(DEMO_ACCOUNT);
  if (error) throw new Error(error.message);
  return db;
}

/**
 * Demo only: "Skip ahead" in the guide. Does the work of the people you don't play
 * (their goals, their reviews, the other manager's sign-off), then hands over to HR,
 * whose turn it is next.
 */
export async function demoSkipAction(form: FormData) {
  if (!env.demoMode) return;
  const kind = String(form.get("kind")) as Skip;
  if (!(kind in NEXT)) return;
  const db = await signInAsHr();
  const cycle = await cycles.getCurrentCycle(db);
  if (cycle) {
    if (kind === "goals") await calibration.demoFillGoals(db, cycle.id);
    if (kind === "reviews") await calibration.demoFill(db, cycle.id);
    if (kind === "signoffs") await calibration.demoSignOffAll(db, cycle.id);
  }
  redirect(NEXT[kind]);
}

/** Demo only: back to the sample company with no cycle, from any page and any person. */
export async function demoResetAction(_prev: ActionResult, _form: FormData): Promise<ActionResult> {
  if (!env.demoMode) return { ok: false, error: "Demo only" };
  const db = await signInAsHr();
  await cycles.resetDemo(db);
  redirect("/hr");
}
