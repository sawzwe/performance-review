"use client";

import { useTranslations } from "next-intl";
import { Field, InfoTip, Input } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { createCycleAction } from "../actions";

export type NewCycleDefaults = { name: string; periodStart: string; periodEnd: string; reviewDeadline: string; selfDeadline: string };

/**
 * Start a new review cycle: the dates people need, and the business rules folded away
 * with sensible defaults (the same ones the current cycle used).
 */
export function NewCycleForm({ d }: { d: NewCycleDefaults }) {
  const t = useTranslations("newCycle");
  const tip = (k: string) => <InfoTip label={t(`f.${k}`)}>{t(`tip.${k}`)}</InfoTip>;
  return (
    <ActionForm action={createCycleAction} className="space-y-5">
      <section className="space-y-4 rounded-xl bg-surface p-5 shadow-card">
        <h2 className="t-h3">{t("basics")}</h2>
        <Field label={t("f.name")}>{(p) => <Input {...p} name="name" required minLength={3} defaultValue={d.name} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("f.periodStart")}>{(p) => <Input {...p} name="periodStart" type="date" required defaultValue={d.periodStart} />}</Field>
          <Field label={t("f.periodEnd")}>{(p) => <Input {...p} name="periodEnd" type="date" required defaultValue={d.periodEnd} />}</Field>
          <Field label={t("f.selfDeadline")} labelAside={tip("selfDeadline")}>{(p) => <Input {...p} name="selfDeadline" type="date" required defaultValue={d.selfDeadline} />}</Field>
          <Field label={t("f.reviewDeadline")} labelAside={tip("reviewDeadline")}>{(p) => <Input {...p} name="reviewDeadline" type="date" required defaultValue={d.reviewDeadline} />}</Field>
        </div>
      </section>

      <details className="group rounded-xl bg-surface p-5 shadow-card">
        <summary className="t-h3 cursor-pointer list-none">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
            {t("rules")}
          </span>
          <span className="t-small mt-1 block font-semibold text-ink-3">{t("rulesHint")}</span>
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t("f.goalWeight")} labelAside={tip("goalWeight")}>{(p) => <Input {...p} name="goalWeight" type="number" min={10} max={90} step={5} required defaultValue={70} />}</Field>
          <Field label={t("f.developBelow")} labelAside={tip("developBelow")}>{(p) => <Input {...p} name="developBelow" type="number" min={1} max={5} step={0.5} required defaultValue={3.5} />}</Field>
          <Field label={t("f.minTenureDays")} labelAside={tip("minTenureDays")}>{(p) => <Input {...p} name="minTenureDays" type="number" min={0} max={365} required defaultValue={90} />}</Field>
          <Field label={t("f.biasThreshold")} labelAside={tip("biasThreshold")}>{(p) => <Input {...p} name="biasThreshold" type="number" min={0.1} max={2} step={0.1} required defaultValue={0.5} />}</Field>
          <Field label={t("f.minReviewsForFlag")} labelAside={tip("minReviewsForFlag")}>{(p) => <Input {...p} name="minReviewsForFlag" type="number" min={2} max={20} required defaultValue={4} />}</Field>
        </div>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="t-small max-w-[60ch] text-ink-3">{t("after")}</p>
        <SubmitButton demo="create-cycle">{t("submit")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
