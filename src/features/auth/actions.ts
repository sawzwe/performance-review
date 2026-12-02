"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/supabase/server";
import type { ActionResult } from "@/shared/ui/forms";
import { LOCALE_COOKIE, LOCALES } from "@/shared/i18n/request";

export async function signInAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = z.object({ email: z.email("Enter a valid email"), password: z.string().min(1, "Enter your password") }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: "Email or password is incorrect" };
  redirect("/");
}

export async function setLocaleAction(form: FormData) {
  const locale = String(form.get("locale"));
  if (!LOCALES.includes(locale as never)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
