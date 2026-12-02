import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/shared/ui/forms";

/** Wrap a server action body: validation errors and database errors become a friendly message. */
export async function runAction(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const message = await fn();
    revalidatePath("/", "layout");
    return { ok: true, message: message ?? "Saved" };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues.map((i) => i.message).join(". ") };
    const msg = e instanceof Error ? e.message : "Something went wrong";
    return { ok: false, error: msg.replace(/^.*?ERROR:\s*/, "") };
  }
}

export const fd = (form: FormData) => Object.fromEntries(form.entries());
