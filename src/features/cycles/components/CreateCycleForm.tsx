"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { createCycleAction } from "../actions";

export function CreateCycleForm() {
  const t = useTranslations("cycles");
  const y = new Date().getFullYear() + 1;
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block">
      <span className="label mb-1 block">{label}</span>
      <input name={name} className={input} required {...props} />
    </label>
  );
  return (
    <ActionForm action={createCycleAction} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">{field("name", t("name"), { defaultValue: `Mid-Year Review ${y}` })}</div>
      {field("periodStart", t("periodStart"), { type: "date", defaultValue: `${y}-01-01` })}
      {field("periodEnd", t("periodEnd"), { type: "date", defaultValue: `${y}-06-30` })}
      {field("reviewDeadline", t("deadline"), { type: "date", defaultValue: `${y}-07-10` })}
      {field("goalWeight", t("goalWeight"), { type: "number", min: 0, max: 100, step: 5, defaultValue: 70 })}
      {field("minTenureDays", t("minTenure"), { type: "number", min: 0, max: 365, defaultValue: 90 })}
      {field("biasThreshold", t("bias"), { type: "number", min: 0.1, max: 2, step: 0.05, defaultValue: 0.5 })}
      {field("minReviewsForFlag", t("minReviews"), { type: "number", min: 1, max: 20, defaultValue: 4 })}
      <div className="sm:col-span-2"><SubmitButton>{t("create")}</SubmitButton></div>
    </ActionForm>
  );
}
