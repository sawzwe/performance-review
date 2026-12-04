"use server";

import { z } from "zod";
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

/** Accept the suggestion for everyone rated by one reviewer, with one shared reason. */
export async function acceptAllForReviewerAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  return runAction(async () => {
    const v = z.object({ cycleId: z.uuid(), reviewerId: z.uuid(), reason: z.string().trim().min(5, "Write a short reason") }).parse(fd(form));
    const db = await createClient();
    const cycle = await getCycle(db, v.cycleId);
    if (!cycle || cycle.status === "published") throw new Error("This cycle can't be changed any more");
    const f = await computeCycleFairness(db, cycle);
    const ids = f.participants.filter((p) => p.reviewer_id === v.reviewerId || p.secondary_reviewer_id === v.reviewerId).map((p) => p.employee_id);
    const pending = f.engine.employees.filter((e) => ids.includes(e.employeeId) && e.needsDecision);
    for (const e of pending) {
      await upsertAdjustment(db, { cycle_id: v.cycleId, employee_id: e.employeeId, raw_score: e.rawScore!, suggested_score: e.suggestedScore!, final_score: e.suggestedScore!, decision: "accept_suggested", reason: v.reason, decided_by: user.employeeId });
    }
    await audit(db, user.employeeId, "adjustment.bulk_accepted", "employee", v.reviewerId, { count: pending.length });
    if (cycle.status === "calibrating") await snapshotCalibration(db, cycle);
    return `Accepted ${pending.length} suggestions`;
  });
}
