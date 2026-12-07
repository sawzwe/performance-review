"use server";

import { getTranslations } from "next-intl/server";
import { env } from "@/shared/config/env";
import * as calibration from "./calibration.service";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/shared/supabase/server";
import { requireRole } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import * as service from "./service";
import { CYCLE_STATUSES } from "@/types/database";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

/** HR: start a new review cycle (a draft). Then open goal setting, then start reviews. */
export async function createCycleAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("newCycle.err");
  let ok = false;
  const res = await runAction(async () => {
    const input = z
      .object({
        name: z.string().trim().min(3, t("name")),
        periodStart: date,
        periodEnd: date,
        reviewDeadline: date,
        selfDeadline: date,
        goalWeight: z.coerce.number().min(10, t("goalWeight")).max(90, t("goalWeight")).transform((n) => n / 100),
        minTenureDays: z.coerce.number().int().min(0).max(365),
        biasThreshold: z.coerce.number().min(0.1).max(2),
        minReviewsForFlag: z.coerce.number().int().min(2).max(20),
        developBelow: z.coerce.number().min(1).max(5),
      })
      .refine((v) => v.periodEnd > v.periodStart, { message: t("period") })
      .refine((v) => v.reviewDeadline > v.periodStart, { message: t("deadline") })
      .refine((v) => v.selfDeadline <= v.reviewDeadline, { message: t("selfDeadline") })
      .parse(fd(form));
    try {
      await service.createCycle(await createClient(), input);
    } catch (e) {
      const m = e instanceof Error ? /OPEN_CYCLE:(.*)/.exec(e.message) : null;
      if (m) throw new Error(t("open", { name: m[1] }));
      throw e;
    }
    ok = true;
  });
  if (ok) redirect("/hr/reviews");
  return res;
}

export async function setDevelopThresholdAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("people.standout");
  return runAction(async () => {
    const { cycleId, value } = z.object({ cycleId: z.uuid(), value: z.coerce.number().min(1).max(5).multipleOf(0.5) }).parse(fd(form));
    await service.setDevelopThreshold(await createClient(), user.employeeId, cycleId, value);
    return t("saved", { value: value.toFixed(1) });
  });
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

/** HR: review and rank / review but don't rank / leave out of this cycle, with a reason. */
export async function setScopeAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("reviews.scope");
  return runAction(async () => {
    const { participantId, scope, note } = z
      .object({ participantId: z.uuid(), scope: z.enum(["rank", "norank", "exclude"]), note: z.string().trim().max(300).optional() })
      .parse(fd(form));
    if (scope !== "rank" && (note ?? "").length < 3) throw new Error(t("needReason"));
    await service.setScope(await createClient(), user.employeeId, participantId, scope, note || null);
    return t(`done.${scope}`);
  });
}

/** HR: stop waiting for these people's reviews. They get no rating this cycle. */
export async function closeWithoutReviewAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("reviews.close");
  return runAction(async () => {
    const ids = z.array(z.uuid()).min(1).parse(form.getAll("participantId"));
    const { note } = z.object({ note: z.string().trim().min(3, t("needReason")).max(300) }).parse(fd(form));
    const n = await service.closeWithoutReview(await createClient(), user.employeeId, ids, note);
    return t("done", { n });
  });
}

/** HR: undo "closed without review" while reviews are still open. */
export async function reopenParticipantAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("reviews.close");
  return runAction(async () => {
    const { participantId } = z.object({ participantId: z.uuid() }).parse(fd(form));
    await service.reopenParticipant(await createClient(), user.employeeId, participantId);
    return t("reopened");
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

/** HR: remind everyone selected (one or many) to finish the reviews they still owe. */
export async function remindReviewsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("participation");
  return runAction(async () => {
    const { cycleId } = z.object({ cycleId: z.uuid() }).parse(fd(form));
    const ids = z.array(z.uuid()).min(1, t("pickSomeone")).parse(form.getAll("employeeId"));
    const db = await createClient();
    for (const id of ids) await service.remindReviewer(db, user.employeeId, cycleId, id, t("message", { name: user.fullName }));
    return t("sent", { n: ids.length });
  });
}

/** Demo only: put the fictional company back to its starting story. */
export async function resetDemoAction(_prev: ActionResult, _form?: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    if (!env.demoMode) throw new Error(t("demoOnly"));
    await service.resetDemo(await createClient());
    return t("reset");
  });
}

/* ---------------- Calibration ---------------- */

const cycleIdOnly = z.object({ cycleId: z.uuid() });

export async function startCalibrationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    await calibration.startCalibration(await createClient(), cycleId);
    return t("started");
  });
}

export async function lockCalibrationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    await calibration.lockCalibration(await createClient(), cycleId).catch((e: Error) => {
      const m = /^PENDING:(\d+)$/.exec(e.message);
      throw new Error(m ? t("pending", { n: Number(m[1]) }) : e.message);
    });
    return t("locked");
  });
}

export async function unlockCalibrationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    await calibration.moveCycle(await createClient(), cycleId, "calibrating");
    return t("unlocked");
  });
}

export async function reopenReviewsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    await calibration.moveCycle(await createClient(), cycleId, "reviewing");
    return t("reopened");
  });
}

export async function publishResultsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    const n = await service.publishCycle(await createClient(), cycleId);
    return t("published", { n });
  });
}

export async function signOffAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("manager");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId, note } = z.object({ cycleId: z.uuid(), note: z.string().trim().max(500).optional() }).parse(fd(form));
    await calibration.signOff(await createClient(), cycleId, user.employeeId, note || null);
    return t("signed");
  });
}

export async function withdrawSignOffAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("manager");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    const { cycleId } = cycleIdOnly.parse(fd(form));
    await calibration.withdrawSignOff(await createClient(), cycleId, user.employeeId);
    return t("withdrawn");
  });
}

/** Demo only: complete the missing reviews so calibration can start. */
export async function demoFillAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    if (!env.demoMode) throw new Error(t("demoOnly"));
    const { cycleId } = cycleIdOnly.parse(fd(form));
    const n = await calibration.demoFill(await createClient(), cycleId);
    return t("filled", { n });
  });
}

/** Demo only: goals and one-to-ones for everyone who has none yet (goal setting). */
export async function demoFillGoalsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    if (!env.demoMode) throw new Error(t("demoOnly"));
    const { cycleId } = cycleIdOnly.parse(fd(form));
    const n = await calibration.demoFillGoals(await createClient(), cycleId);
    return t("goalsFilled", { n });
  });
}

/** Demo only: sign off calibration for every manager who hasn't. */
export async function demoSignOffAllAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("hr");
  const t = await getTranslations("calib.msg");
  return runAction(async () => {
    if (!env.demoMode) throw new Error(t("demoOnly"));
    const { cycleId } = cycleIdOnly.parse(fd(form));
    const n = await calibration.demoSignOffAll(await createClient(), cycleId);
    return t("signedAll", { n });
  });
}
