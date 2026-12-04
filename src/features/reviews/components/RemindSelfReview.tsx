"use client";

import { useTranslations } from "next-intl";
import { Badge, type ButtonVariant } from "@/shared/ui";
import { SubmitButton, useFormAction, PendingContext } from "@/shared/ui/forms";
import { remindSelfReviewAction } from "../actions";

/**
 * Remind one person (or everyone listed) to do their self review. After sending it
 * turns into a "Reminded" badge in place, so it can't be sent twice by accident.
 */
export function RemindSelfReview({ cycleId, employeeIds, label, variant = "ghost" }: { cycleId: string; employeeIds: string[]; label: string; variant?: ButtonVariant }) {
  const t = useTranslations("team.remind");
  const { state, onSubmit, pending } = useFormAction(remindSelfReviewAction);
  if (state?.ok) return <Badge tone="success">{t("done")}</Badge>;
  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} title={state?.error}>
        <input type="hidden" name="cycleId" value={cycleId} />
        {employeeIds.map((id) => <input key={id} type="hidden" name="employeeId" value={id} />)}
        <SubmitButton variant={variant} size="sm">{label}</SubmitButton>
      </form>
    </PendingContext.Provider>
  );
}
