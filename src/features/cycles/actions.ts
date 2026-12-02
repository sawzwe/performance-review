"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/shared/supabase/server";
import { requireRole } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import * as service from "./service";
import { CYCLE_STATUSES } from "@/types/database";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

export async function createCycleAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  let id = "";
  const res = await runAction(async () => {
    const input = z
      .object({
        name: z.string().trim().min(3, "Give the cycle a name"),
        periodStart: date,
        periodEnd: date,
        reviewDeadline: date,
        goalWeight: z.coerce.number().min(0).max(100).transform((n) => n / 100),
        minTenureDays: z.coerce.number().int().min(0).max(365),
        biasThreshold: z.coerce.number().min(0.1).max(2),
        minReviewsForFlag: z.coerce.number().int().min(1).max(20),
      })
      .refine((v) => v.periodEnd > v.periodStart, { message: "The period must end after it starts" })
      .parse(fd(form));
    id = await service.createCycle(await createClient(), input);
  });
  if (res?.ok && id) redirect(`/hr/cycles/${id}`);
  return res;
}

export async function advanceCycleAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  return runAction(async () => {
    const { cycleId, to } = z.object({ cycleId: z.uuid(), to: z.enum(CYCLE_STATUSES as [string, ...string[]]) }).parse(fd(form));
    const db = await createClient();
    if (to === "published") {
      const n = await service.publishCycle(db, cycleId);
      return `Published ${n} results`;
    }
    await service.advanceCycle(db, cycleId, to as never);
    return "Cycle status updated";
  });
}

export async function assignReviewerAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const { participantId, reviewerId } = z.object({ participantId: z.uuid(), reviewerId: z.uuid({ message: "Pick a reviewer" }) }).parse(fd(form));
    await service.assignReviewer(await createClient(), user.employeeId, participantId, reviewerId);
    return "Reviewer assigned";
  });
}

export async function extendDeadlineAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const { participantIds, date: d, note } = z
      .object({ participantIds: z.string().min(1), date, note: z.string().trim().max(300).optional() })
      .parse(fd(form));
    const db = await createClient();
    for (const id of participantIds.split(",")) await service.extendDeadline(db, user.employeeId, id, d, note || null);
    return `Deadline extended to ${d}`;
  });
}

export async function setExcludedAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const { participantId, excluded, note } = z
      .object({ participantId: z.uuid(), excluded: z.enum(["true", "false"]), note: z.string().trim().max(300).optional() })
      .parse(fd(form));
    if (excluded === "true" && !note) throw new Error("Say why this person is excluded");
    await service.setExcluded(await createClient(), user.employeeId, participantId, excluded === "true", note || null);
    return excluded === "true" ? "Excluded from this cycle" : "Included again";
  });
}

export async function setRankableAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const { participantId, rankable } = z.object({ participantId: z.uuid(), rankable: z.enum(["true", "false"]) }).parse(fd(form));
    await service.setRankable(await createClient(), user.employeeId, participantId, rankable === "true");
    return "Updated";
  });
}

export async function remindAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const { cycleId, reviewerId, message } = z.object({ cycleId: z.uuid(), reviewerId: z.uuid(), message: z.string().trim().min(5) }).parse(fd(form));
    await service.remindReviewer(await createClient(), user.employeeId, cycleId, reviewerId, message);
    return "Reminder sent";
  });
}

export async function resetDemoAction(_prev: ActionResult, _form?: FormData): Promise<ActionResult> {
  await requireRole("hr");
  return runAction(async () => {
    await service.resetDemo(await createClient());
    return "Demo data reset";
  });
}
