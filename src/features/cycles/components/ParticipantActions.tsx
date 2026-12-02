"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { assignReviewerAction, extendDeadlineAction, remindAction, resetDemoAction, setExcludedAction, setRankableAction } from "../actions";

export function AssignReviewer({ participantId, options }: { participantId: string; options: { id: string; label: string }[] }) {
  const t = useTranslations("hr");
  return (
    <ActionForm action={assignReviewerAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="participantId" value={participantId} />
      <select name="reviewerId" className={`${input} w-auto min-w-48`} defaultValue="" aria-label={t("chooseReviewer")}>
        <option value="" disabled>{t("chooseReviewer")}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <SubmitButton variant="secondary">{t("assign")}</SubmitButton>
    </ActionForm>
  );
}

export function ExtendDeadline({ participantIds, defaultDate }: { participantIds: string[]; defaultDate: string }) {
  const t = useTranslations("hr");
  return (
    <ActionForm action={extendDeadlineAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="participantIds" value={participantIds.join(",")} />
      <input type="date" name="date" defaultValue={defaultDate} className={`${input} w-auto`} aria-label="New deadline" />
      <SubmitButton variant="secondary">{t("extend")}</SubmitButton>
    </ActionForm>
  );
}

export function RemindReviewer({ cycleId, reviewerId, message }: { cycleId: string; reviewerId: string; message: string }) {
  const t = useTranslations("hr");
  return (
    <ActionForm action={remindAction}>
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="reviewerId" value={reviewerId} />
      <input type="hidden" name="message" value={message} />
      <SubmitButton variant="secondary">{t("remind")}</SubmitButton>
    </ActionForm>
  );
}

export function ExcludeToggle({ participantId, excluded }: { participantId: string; excluded: boolean }) {
  const t = useTranslations("cycles");
  if (excluded) {
    return (
      <ActionForm action={setExcludedAction}>
        <input type="hidden" name="participantId" value={participantId} />
        <input type="hidden" name="excluded" value="false" />
        <SubmitButton variant="ghost">{t("include")}</SubmitButton>
      </ActionForm>
    );
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-bad">{t("exclude")}</summary>
      <ActionForm action={setExcludedAction} className="mt-2 flex flex-wrap gap-2">
        <input type="hidden" name="participantId" value={participantId} />
        <input type="hidden" name="excluded" value="true" />
        <input name="note" placeholder={t("excludeReason")} className={`${input} w-56`} required />
        <SubmitButton variant="danger">{t("exclude")}</SubmitButton>
      </ActionForm>
    </details>
  );
}

export function RankToggle({ participantId, rankable }: { participantId: string; rankable: boolean }) {
  const t = useTranslations("cycles");
  return (
    <ActionForm action={setRankableAction}>
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="rankable" value={rankable ? "false" : "true"} />
      <SubmitButton variant="ghost">{rankable ? t("rankOff") : t("rankOn")}</SubmitButton>
    </ActionForm>
  );
}

export function ResetDemoButton() {
  const t = useTranslations("hr");
  return (
    <ActionForm action={resetDemoAction}>
      <SubmitButton variant="secondary">{t("reset")}</SubmitButton>
    </ActionForm>
  );
}
