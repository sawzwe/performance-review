"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input } from "@/shared/ui";
import { GOAL_STATUSES } from "@/types/database";
import { addGoalAction, updateGoalAction } from "../actions";

export function GoalUpdateForm({ goalId, progress, status, lateReason }: { goalId: string; progress: number; status: string; lateReason: string | null }) {
  const t = useTranslations();
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-accent">{t("goals.update")}</summary>
      <ActionForm action={updateGoalAction} className="mt-2 grid gap-3 rounded-md bg-panel p-3 sm:grid-cols-3">
        <input type="hidden" name="goalId" value={goalId} />
        <label className="block"><span className="label mb-1 block">{t("goals.progress")}</span><input type="number" name="progress" min={0} max={100} defaultValue={progress} className={input} /></label>
        <label className="block sm:col-span-2"><span className="label mb-1 block">{t("goals.status")}</span>
          <select name="status" defaultValue={status} className={input}>{GOAL_STATUSES.map((s) => <option key={s} value={s}>{t(`status.goal.${s}`)}</option>)}</select>
        </label>
        <label className="block sm:col-span-3"><span className="label mb-1 block">{t("goals.lateReason")}</span>
          <input name="lateReason" defaultValue={lateReason ?? ""} className={input} />
          <span className="mt-1 block text-xs text-mute">{t("goals.lateReasonHint")}</span>
        </label>
        <div className="sm:col-span-3"><SubmitButton variant="secondary">{t("goals.save")}</SubmitButton></div>
      </ActionForm>
    </details>
  );
}

export function AddGoalForm({ cycleId, employeeId }: { cycleId: string; employeeId: string }) {
  const t = useTranslations("goals");
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer font-medium text-accent">+ {t("add")}</summary>
      <ActionForm action={addGoalAction} className="mt-3 grid gap-3 rounded-md bg-panel p-4 sm:grid-cols-2">
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="employeeId" value={employeeId} />
        <label className="block sm:col-span-2"><span className="label mb-1 block">{t("title")}</span><input name="title" required className={input} /></label>
        <label className="block sm:col-span-2"><span className="label mb-1 block">{t("metric")}</span><input name="metric" required className={input} /></label>
        <label className="block"><span className="label mb-1 block">{t("weight")}</span><input name="weight" type="number" min={5} max={100} defaultValue={20} className={input} /></label>
        <label className="block"><span className="label mb-1 block">{t("priority")}</span>
          <select name="priority" defaultValue="medium" className={input}>{(["high", "medium", "low"] as const).map((p) => <option key={p} value={p}>{t(`priorityValue.${p}`)}</option>)}</select>
        </label>
        <label className="block"><span className="label mb-1 block">{t("dueDate")}</span><input name="dueDate" type="date" required className={input} /></label>
        <label className="block"><span className="label mb-1 block">{t("estimate")}</span><input name="estimateDays" type="number" min={1} defaultValue={20} className={input} /></label>
        <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="isStretch" /> {t("stretch")}</label>
        <div className="sm:col-span-2"><SubmitButton>{t("add")}</SubmitButton></div>
      </ActionForm>
    </details>
  );
}
