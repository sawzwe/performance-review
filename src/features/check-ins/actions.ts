"use server";

import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import { requireUser } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { insertCheckIn } from "./repo";

/**
 * Log a one-to-one. Either side can: the employee for themselves, or their manager
 * (the database allows yourself, people you review, or HR). Both see it, and so does HR.
 */
export async function addCheckInAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const t = await getTranslations("oneToOne");
  return runAction(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const v = z
      .object({
        cycleId: z.uuid(),
        employeeId: z.uuid(),
        heldOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("err.date")).refine((d) => d <= today, t("err.future")),
        mood: z.coerce.number().int().min(1).max(5).optional().or(z.literal("").transform(() => undefined)),
        highlights: z.string().trim().max(1000).optional(),
        blockers: z.string().trim().max(1000).optional(),
        nextSteps: z.string().trim().max(1000).optional(),
      })
      .parse(fd(form));
    if (!v.highlights && !v.blockers && !v.nextSteps) throw new Error(t("err.empty"));
    await insertCheckIn(await createClient(), {
      cycle_id: v.cycleId,
      employee_id: v.employeeId,
      author_id: user.employeeId,
      held_on: v.heldOn,
      mood: v.mood ?? null,
      highlights: v.highlights || null,
      blockers: v.blockers || null,
      next_steps: v.nextSteps || null,
    });
    return t("saved");
  });
}
