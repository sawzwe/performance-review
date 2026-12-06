"use server";

import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import { requireRole } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { getCycle, audit } from "@/features/cycles/repo";
import { upsertAdjustment } from "@/features/reviews/repo";
import { computeCycleFairness } from "./service";
import { snapshotCalibration } from "@/features/cycles/calibration.service";

/** HR records a decision on one person's suggested adjustment. The reason is required. */
export async function decideAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const v = z
      .object({
        cycleId: z.uuid(),
        employeeId: z.uuid(),
        decision: z.enum(["accept_suggested", "keep_raw", "override"]),
        override: z.string().optional(),
        reason: z.string().trim().min(5, "Write a short reason (at least 5 characters)"),
      })
      .parse(fd(form));
    const db = await createClient();
    const cycle = await getCycle(db, v.cycleId);
    if (!cycle || cycle.status === "published") throw new Error("This cycle can't be changed any more");
    const f = await computeCycleFairness(db, cycle);
    const e = f.engine.employees.find((x) => x.employeeId === v.employeeId);
    if (!e || e.rawScore === null || e.suggestedScore === null) throw new Error("This person has no score yet");
    let final = v.decision === "accept_suggested" ? e.suggestedScore : e.rawScore;
    if (v.decision === "override") {
      final = Number(v.override);
      if (!Number.isFinite(final) || final < 1 || final > 5) throw new Error("Override must be between 1 and 5");
    }
    await upsertAdjustment(db, { cycle_id: v.cycleId, employee_id: v.employeeId, raw_score: e.rawScore, suggested_score: e.suggestedScore, final_score: final, decision: v.decision, reason: v.reason, decided_by: user.employeeId });
    await audit(db, user.employeeId, "adjustment.decided", "employee", v.employeeId, { decision: v.decision, final });
    if (cycle.status === "calibrating") await snapshotCalibration(db, cycle); // keep the shared view current
    return "Decision saved";
  });
}

/**
 * One decision for a flagged manager's team: use the suggested scores, or keep the
 * manager's. Applies to everyone they reviewed alone. People who moved teams are decided
 * one by one, and anyone HR gave their own score keeps it.
 */
export async function decideTeamAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("fair.team");
  return runAction(async () => {
    const v = z
      .object({ cycleId: z.uuid(), reviewerId: z.uuid(), decision: z.enum(["accept_suggested", "keep_raw"]), reason: z.string().trim().min(5, t("needReason")) })
      .parse(fd(form));
    const db = await createClient();
    const cycle = await getCycle(db, v.cycleId);
    if (!cycle || cycle.status === "published") throw new Error("This cycle can't be changed any more");
    const f = await computeCycleFairness(db, cycle);
    const alone = new Set(f.participants.filter((p) => p.reviewer_id === v.reviewerId && !p.secondary_reviewer_id).map((p) => p.employee_id));
    const targets = f.engine.employees.filter((e) => alone.has(e.employeeId) && e.rawScore !== null && e.suggestedScore !== null && (e.needsDecision || (e.decision && e.decision.decision !== "override")));
    for (const e of targets) {
      const final = v.decision === "accept_suggested" ? e.suggestedScore! : e.rawScore!;
      await upsertAdjustment(db, { cycle_id: v.cycleId, employee_id: e.employeeId, raw_score: e.rawScore!, suggested_score: e.suggestedScore!, final_score: final, decision: v.decision, reason: v.reason, decided_by: user.employeeId });
    }
    await audit(db, user.employeeId, "adjustment.team_decided", "employee", v.reviewerId, { decision: v.decision, count: targets.length });
    if (cycle.status === "calibrating") await snapshotCalibration(db, cycle);
    return t(v.decision === "accept_suggested" ? "doneCorrected" : "doneKept", { n: targets.length });
  });
}
