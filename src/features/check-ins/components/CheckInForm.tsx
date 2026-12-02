"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { addCheckInAction } from "../actions";

export function CheckInForm({ cycleId, employeeId }: { cycleId: string; employeeId: string }) {
  const t = useTranslations("person");
  return (
    <details className="mb-4 text-sm">
      <summary className="cursor-pointer font-medium text-accent">+ {t("addCheckIn")}</summary>
      <ActionForm action={addCheckInAction} className="mt-3 space-y-3 rounded-md bg-panel p-4">
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="employeeId" value={employeeId} />
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="label mb-1">{t("mood")}</legend>
          {[1, 2, 3, 4, 5].map((m) => (
            <label key={m} className="flex items-center gap-1"><input type="radio" name="mood" value={m} defaultChecked={m === 3} /> {m}</label>
          ))}
        </fieldset>
        <label className="block"><span className="label mb-1 block">{t("highlights")}</span><textarea name="highlights" rows={2} className={input} /></label>
        <label className="block"><span className="label mb-1 block">{t("blockers")}</span><textarea name="blockers" rows={2} className={input} /></label>
        <label className="block"><span className="label mb-1 block">{t("nextSteps")}</span><textarea name="nextSteps" rows={2} className={input} /></label>
        <SubmitButton variant="secondary">{t("saveCheckIn")}</SubmitButton>
      </ActionForm>
    </details>
  );
}
