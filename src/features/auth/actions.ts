"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import type { ActionResult } from "@/shared/ui/forms";
import { LOCALE_COOKIE, LOCALES } from "@/shared/i18n/request";
import { env } from "@/shared/config/env";
import { DEMO_PASSWORD, PERSONAS } from "./demo";

/** Where each role lands. Managers land on their team; "/" would work too, one redirect later. */
function homeForRole(role: string | undefined) {
  return role === "hr" ? "/hr" : role === "manager" ? "/team" : role === "employee" ? "/me" : "/";
}

export async function signInAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const t = await getTranslations("login");
  const parsed = z
    .object({ email: z.email(t("invalidEmail")), password: z.string().min(1, t("missingPassword")) })
    .safeParse({ email: String(form.get("email") ?? "").trim(), password: form.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Same message for unknown email and wrong password, so the form doesn't reveal who has an account.
  if (error) return { ok: false, error: t("invalid") };
  // Straight to the right home, instead of "/" and a second redirect.
  const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", data.user.id).maybeSingle();
  redirect(homeForRole(profile?.role));
}

export async function setLocaleAction(form: FormData) {
  const locale = String(form.get("locale"));
  if (!LOCALES.includes(locale as never)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

/**
 * Demo only: switch to one of the fixed story characters to see the app as them.
 * Signs out of this browser's session and signs in as the chosen person.
 */
export async function switchPersonaAction(form: FormData) {
  if (!env.demoMode) return;
  const persona = PERSONAS.find((p) => p.code === form.get("code"));
  if (!persona) return;
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.signInWithPassword({ email: persona.email, password: DEMO_PASSWORD });
  // The demo guide sends the page the next step happens on. Only same-site paths are allowed.
  const next = String(form.get("next") ?? "");
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : null;
  redirect(error ? "/login" : (safe ?? homeForRole(persona.role)));
}
