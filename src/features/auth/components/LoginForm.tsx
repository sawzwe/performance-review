"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { Button, Field, Input } from "@/shared/ui";
import { signInAction } from "../actions";

type Demo = { email: string; password: string } | null;

export function LoginForm({ demo }: { demo: Demo }) {
  const t = useTranslations("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="space-y-6">
      <ActionForm action={signInAction} className="space-y-4">
        <Field label={t("email")}>
          {(p) => <Input {...p} name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label={t("password")}>
          {(p) => <Input {...p} name="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <div className="pt-2">
          <SubmitButton size="lg" block>{t("submit")}</SubmitButton>
        </div>
      </ActionForm>

      {demo && (
        <div className="rounded-xl bg-info-soft p-4">
          <p className="t-h3 text-ink">{t("demoTitle")}</p>
          <p className="t-small mt-0.5 text-ink-2">{t("demoBody")}</p>
          <dl className="t-small mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-ink-2">{t("email")}</dt>
            <dd className="text-ink">{demo.email}</dd>
            <dt className="text-ink-2">{t("password")}</dt>
            <dd className="text-ink">{demo.password}</dd>
          </dl>
          <Button
            variant="secondary"
            block
            className="mt-4"
            onClick={() => {
              setEmail(demo.email);
              setPassword(demo.password);
            }}
          >
            {t("useDemo")}
          </Button>
        </div>
      )}
    </div>
  );
}
