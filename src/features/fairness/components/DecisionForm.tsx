"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { acceptAllForReviewerAction, decideAction } from "../actions";

export function DecisionForm({ cycleId, employeeId, suggested, raw }: { cycleId: string; employeeId: string; suggested: number; raw: number }) {
  const t = useTranslations("fairness");
  const [decision, setDecision] = useState("accept_suggested");
  return (
    <ActionForm action={decideAction} className="space-y-2">
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <legend className="sr-only">{t("decide")}</legend>
        {(["accept_suggested", "keep_raw", "override"] as const).map((d) => (
          <label key={d} className="flex items-center gap-1.5">
            <input type="radio" name="decision" value={d} checked={decision === d} onChange={() => setDecision(d)} />
            {t(`decision.${d}`)}{d === "accept_suggested" ? ` (${suggested.toFixed(2)})` : d === "keep_raw" ? ` (${raw.toFixed(2)})` : ""}
          </label>
        ))}
      </fieldset>
      {decision === "override" && <input name="override" type="number" min={1} max={5} step={0.01} defaultValue={suggested.toFixed(2)} className={`${input} w-28`} aria-label={t("final")} />}
      <div className="flex flex-wrap gap-2">
        <input name="reason" required minLength={5} placeholder={t("reason")} className={`${input} min-w-56 flex-1`} />
        <SubmitButton variant="secondary">{t("save")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AcceptAllForm({ cycleId, reviewerId, defaultReason }: { cycleId: string; reviewerId: string; defaultReason: string }) {
  const t = useTranslations("fairness");
  return (
    <ActionForm action={acceptAllForReviewerAction} className="mt-2 flex flex-wrap gap-2">
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="reviewerId" value={reviewerId} />
      <input name="reason" required defaultValue={defaultReason} className={`${input} min-w-64 flex-1`} aria-label={t("reason")} />
      <SubmitButton variant="secondary">{t("acceptAll")}</SubmitButton>
    </ActionForm>
  );
}
