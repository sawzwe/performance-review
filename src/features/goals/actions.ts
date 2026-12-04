"use server";

import { z } from "zod";
import { createClient } from "@/shared/supabase/server";
import { requireUser } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { getGoal, insertGoal, updateGoal } from "./repo";
import { goalHealth } from "./health";
import { priorityWeight } from "./priority";
import { GOAL_STATUSES } from "@/types/database";
import { getTranslations } from "next-intl/server";

export async function updateGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  const t = await getTranslations("goalForm");
  return runAction(async () => {
    const v = z
      .object({
        goalId: z.uuid(),
        // Progress is no longer asked for: status says where a goal stands.
        status: z.enum(GOAL_STATUSES as [string, ...string[]]),
        lateReason: z.string().trim().max(500).optional(),
      })
      .parse(fd(form));
    const db = await createClient();
    const goal = await getGoal(db, v.goalId);
    if (!goal) throw new Error(t("err.notFound"));
    const today = new Date().toISOString().slice(0, 10);
    const completedAt = v.status === "done" ? goal.completed_at ?? today : null;
    const next = { ...goal, status: v.status as never, progress: v.status === "done" ? 100 : goal.progress, completed_at: completedAt, late_reason: v.lateReason || goal.late_reason };
    // Estimates are ranges: being late is allowed, but it needs a reason.
    const h = goalHealth({ status: next.status, startDate: next.start_date, dueDate: next.due_date, completedAt: next.completed_at, estimateDays: next.estimate_days, lateReason: next.late_reason });
    if (h.state === "needs_reason") throw new Error(t("err.needsReason"));
    await updateGoal(db, v.goalId, { status: next.status, progress: next.progress, completed_at: completedAt, late_reason: next.late_reason });
    return t("updated");
  });
}

export async function addGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  const t = await getTranslations("goalForm");
  return runAction(async () => {
    const v = z
      .object({
        cycleId: z.uuid(),
        employeeId: z.uuid(),
        title: z.string().trim().min(3, t("err.title")),
        metric: z.string().trim().min(3, t("err.metric")),
        priority: z.enum(["high", "medium", "low"]),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("err.due")),
        estimateDays: z.coerce.number().int().min(1).max(250),
        isStretch: z.string().optional(),
        crossTeam: z.string().optional(),
      })
      .parse(fd(form));
    await insertGoal(await createClient(), {
      cycle_id: v.cycleId,
      employee_id: v.employeeId,
      title: v.title,
      metric: v.metric,
      // Kept in sync with priority for anyone reading the table; the score uses priority.
      weight: priorityWeight(v.priority),
      priority: v.priority,
      due_date: v.dueDate,
      start_date: new Date().toISOString().slice(0, 10),
      estimate_days: v.estimateDays,
      is_stretch: v.isStretch === "on",
      cross_team: v.crossTeam === "on",
      status: "not_started",
    });
    return t("added");
  });
}

/** Manager (or HR): agree a proposed goal, or ask for a change with a note. The database checks who may. */
export async function decideGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  const t = await getTranslations("goalForm");
  return runAction(async () => {
    const v = z
      .object({ goalId: z.uuid(), decision: z.enum(["agree", "change"]), note: z.string().trim().max(500).optional() })
      .parse(fd(form));
    if (v.decision === "change" && !v.note) throw new Error(t("err.changeNote"));
    const db = await createClient();
    const goal = await getGoal(db, v.goalId);
    if (!goal) throw new Error(t("err.notFound"));
    await updateGoal(db, v.goalId, { approval: v.decision === "agree" ? "agreed" : "changes_requested", approval_note: v.decision === "change" ? v.note : null });
    return t(v.decision === "agree" ? "agreed" : "changeAsked");
  });
}

/** Employee: change a goal that isn't agreed yet. Changing it sends it back to the manager. */
export async function editGoalAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  const t = await getTranslations("goalForm");
  return runAction(async () => {
    const v = z
      .object({
        goalId: z.uuid(),
        title: z.string().trim().min(3, t("err.title")),
        metric: z.string().trim().min(3, t("err.metric")),
        priority: z.enum(["high", "medium", "low"]),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("err.due")),
      })
      .parse(fd(form));
    const db = await createClient();
    const goal = await getGoal(db, v.goalId);
    if (!goal) throw new Error(t("err.notFound"));
    await updateGoal(db, v.goalId, { title: v.title, metric: v.metric, priority: v.priority, weight: priorityWeight(v.priority), due_date: v.dueDate });
    return t("sentAgain");
  });
}
