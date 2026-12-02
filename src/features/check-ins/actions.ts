"use server";

import { z } from "zod";
import { createClient } from "@/shared/supabase/server";
import { requireUser } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { insertCheckIn } from "./repo";

export async function addCheckInAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const v = z
      .object({
        cycleId: z.uuid(),
        employeeId: z.uuid(),
        mood: z.coerce.number().int().min(1).max(5).optional(),
        highlights: z.string().trim().max(1000).optional(),
        blockers: z.string().trim().max(1000).optional(),
        nextSteps: z.string().trim().max(1000).optional(),
      })
      .parse(fd(form));
    if (!v.highlights && !v.blockers && !v.nextSteps) throw new Error("Write at least one note");
    await insertCheckIn(await createClient(), {
      cycle_id: v.cycleId,
      employee_id: v.employeeId,
      author_id: user.employeeId,
      held_on: new Date().toISOString().slice(0, 10),
      mood: v.mood ?? null,
      highlights: v.highlights || null,
      blockers: v.blockers || null,
      next_steps: v.nextSteps || null,
    });
    return "Check-in saved";
  });
}
