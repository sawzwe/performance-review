"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { requestExplanationAction } from "../actions";

export function AskWhyForm({ cycleId }: { cycleId: string }) {
  const t = useTranslations("me");
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-accent">{t("ask")}</summary>
      <ActionForm action={requestExplanationAction} className="mt-2 flex flex-wrap gap-2">
        <input type="hidden" name="cycleId" value={cycleId} />
        <input name="question" required placeholder={t("askPlaceholder")} className={`${input} min-w-64 flex-1`} />
        <SubmitButton variant="secondary">{t("send")}</SubmitButton>
      </ActionForm>
    </details>
  );
}
