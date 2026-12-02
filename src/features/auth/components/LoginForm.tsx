"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { signInAction } from "../actions";

export function LoginForm({ email, password }: { email?: string; password?: string }) {
  const t = useTranslations("login");
  return (
    <ActionForm action={signInAction} className="space-y-4">
      <label className="block">
        <span className="label mb-1 block">{t("email")}</span>
        <input name="email" type="email" required autoComplete="username" defaultValue={email} className={input} />
      </label>
      <label className="block">
        <span className="label mb-1 block">{t("password")}</span>
        <input name="password" type="password" required autoComplete="current-password" defaultValue={password} className={input} />
      </label>
      <SubmitButton className="w-full">{t("submit")}</SubmitButton>
    </ActionForm>
  );
}
