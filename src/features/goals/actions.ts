"use server";

import { z } from "zod";
import { createClient } from "@/shared/supabase/server";
import { requireUser } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { getGoal, insertGoal, updateGoal } from "./repo";
import { goalHealth } from "./health";
import { GOAL_STATUSES } from "@/types/database";

export async function updateGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  return runAction(async () => {
    const v = z
      .object({
        goalId: z.uuid(),
        progress: z.coerce.number().int().min(0).max(100),
        status: z.enum(GOAL_STATUSES as [string, ...string[]]),
        lateReason: z.string().trim().max(500).optional(),
      })
      .parse(fd(form));
    const db = await createClient();
    const goal = await getGoal(db, v.goalId);
    if (!goal) throw new Error("Goal not found");
    const today = new Date().toISOString().slice(0, 10);
    const completedAt = v.status === "done" ? goal.completed_at ?? today : null;
    const next = { ...goal, status: v.status as never, progress: v.status === "done" ? 100 : v.progress, completed_at: completedAt, late_reason: v.lateReason || goal.late_reason };
    // Estimates are ranges: being late is allowed, but it needs a reason.
    const h = goalHealth({ status: next.status, startDate: next.start_date, dueDate: next.due_date, completedAt: next.completed_at, estimateDays: next.estimate_days, lateReason: next.late_reason });
    if (h.state === "needs_reason") throw new Error("This goal is late or blocked. Add a short reason (e.g. system down, dependency, scope change).");
    await updateGoal(db, v.goalId, { status: next.status, progress: next.progress, completed_at: completedAt, late_reason: next.late_reason });
    return "Goal updated";
  });
}

export async function addGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const v = z
      .object({
        cycleId: z.uuid(),
        employeeId: z.uuid(),
        title: z.string().trim().min(3, "Give the goal a title"),
        metric: z.string().trim().min(3, "Say how success is measured"),
        weight: z.coerce.number().int().min(5).max(100),
        priority: z.enum(["high", "medium", "low"]),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date"),
        estimateDays: z.coerce.number().int().min(1).max(250),
        isStretch: z.string().optional(),
      })
      .parse(fd(form));
    await insertGoal(await createClient(), {
      cycle_id: v.cycleId,
      employee_id: v.employeeId,
      title: v.title,
      metric: v.metric,
      weight: v.weight,
      priority: v.priority,
      due_date: v.dueDate,
      start_date: new Date().toISOString().slice(0, 10),
      estimate_days: v.estimateDays,
      is_stretch: v.isStretch === "on",
      status: "not_started",
    });
    return user.employeeId === v.employeeId ? "Goal added" : "Goal added for your team member";
  });
}
