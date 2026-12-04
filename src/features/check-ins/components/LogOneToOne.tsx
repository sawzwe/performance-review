"use client";

import { useTranslations } from "next-intl";
import { ActionDialog, Field, Input, Textarea } from "@/shared/ui";
import type { ButtonSize, ButtonVariant } from "@/shared/ui";
import { addCheckInAction } from "../actions";

/** Log a one-to-one that happened: when, how it felt, and three short notes. */
export function LogOneToOne({
  cycleId,
  employeeId,
  withName,
  today,
  variant = "soft",
  size = "sm",
  block,
}: {
  cycleId: string;
  employeeId: string;
  withName: string;
  today: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
}) {
  const t = useTranslations("oneToOne");
  return (
    <ActionDialog
      trigger={t("log")}
      triggerVariant={variant}
      triggerSize={size}
      triggerBlock={block}
      title={t("logTitle")}
      description={t("logHint", { name: withName })}
      action={addCheckInAction}
      submitLabel={t("save")}
      cancelLabel={t("cancel")}
    >
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("date")}>{(p) => <Input {...p} name="heldOn" type="date" max={today} defaultValue={today} required />}</Field>
        <fieldset className="space-y-1.5">
          <legend className="t-small mb-1.5 font-bold text-ink">{t("mood")}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((m) => (
              <label key={m} className="flex-1">
                <input type="radio" name="mood" value={m} className="peer sr-only" />
                <span className="flex h-11 cursor-pointer items-center justify-center rounded-[12px] bg-sunken text-[14px] font-black text-ink-2 shadow-[inset_0_0_0_2px_var(--color-line)] peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-checked:shadow-[inset_0_0_0_2px_var(--color-brand)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                  {m}
                </span>
              </label>
            ))}
          </div>
          <p className="t-small text-ink-3">{t("moodHint")}</p>
        </fieldset>
      </div>
      <Field label={t("highlights")}>{(p) => <Textarea {...p} name="highlights" rows={2} className="min-h-[64px]" placeholder={t("highlightsHint")} />}</Field>
      <Field label={t("blockers")}>{(p) => <Textarea {...p} name="blockers" rows={2} className="min-h-[64px]" placeholder={t("blockersHint")} />}</Field>
      <Field label={t("nextSteps")}>{(p) => <Textarea {...p} name="nextSteps" rows={2} className="min-h-[64px]" placeholder={t("nextStepsHint")} />}</Field>
    </ActionDialog>
  );
}
