"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import type { ActionResult } from "@/shared/ui/forms";
import { LOCALE_COOKIE, LOCALES } from "@/shared/i18n/request";

export async function signInAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const t = await getTranslations("login");
  const parsed = z
    .object({ email: z.email(t("invalidEmail")), password: z.string().min(1, t("missingPassword")) })
    .safeParse({ email: String(form.get("email") ?? "").trim(), password: form.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // Same message for unknown email and wrong password, so the form doesn't reveal who has an account.
  if (error) return { ok: false, error: t("invalid") };
  redirect("/");
}

export async function setLocaleAction(form: FormData) {
  const locale = String(form.get("locale"));
  if (!LOCALES.includes(locale as never)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
