"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { btn, input } from "@/shared/ui";
import { signInAction } from "../actions";

type Demo = { email: string; password: string } | null;

export function LoginForm({ demo }: { demo: Demo }) {
  const t = useTranslations("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="space-y-6">
      <ActionForm action={signInAction} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t("email")}</span>
          <input name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t("password")}</span>
          <input name="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        </label>
        <SubmitButton className="w-full">{t("submit")}</SubmitButton>
      </ActionForm>

      {demo && (
        <div className="rounded-md border border-line p-4 text-sm">
          <p className="font-medium">{t("demoTitle")}</p>
          <p className="mt-1 text-mute">{t("demoBody")}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-mute">{t("email")}</dt>
            <dd className="font-mono">{demo.email}</dd>
            <dt className="text-mute">{t("password")}</dt>
            <dd className="font-mono">{demo.password}</dd>
          </dl>
          <button
            type="button"
            className={`${btn.secondary} mt-3 w-full`}
            onClick={() => {
              setEmail(demo.email);
              setPassword(demo.password);
            }}
          >
            {t("useDemo")}
          </button>
        </div>
      )}
    </div>
  );
}
