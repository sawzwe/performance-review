"use server";

import { z } from "zod";
import { createClient } from "@/shared/supabase/server";
import { requireUser } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { insertExplanationRequest } from "./repo";

export async function requestExplanationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const v = z.object({ cycleId: z.uuid(), question: z.string().trim().min(5, "Write your question") }).parse(fd(form));
    await insertExplanationRequest(await createClient(), { cycle_id: v.cycleId, employee_id: user.employeeId, question: v.question });
    return "Sent to HR. They'll get back to you.";
  });
}
