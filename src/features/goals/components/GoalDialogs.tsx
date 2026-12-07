"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionDialog, Checkbox, Field, InfoTip, Input, Select, Textarea, type ButtonSize, type ButtonVariant } from "@/shared/ui";
import { GOAL_STATUSES } from "@/types/database";
import { addGoalAction, editGoalAction, updateGoalAction } from "../actions";

/** Update where a goal stands (its status). A late or blocked goal needs a reason (checked on the server). */
export function UpdateGoalDialog({ goal }: { goal: { id: string; title: string; status: string; lateReason: string | null; overdue: boolean } }) {
  const t = useTranslations("goalForm");
  const tg = useTranslations("people.goal");
  const [status, setStatus] = useState(goal.status);
  const reasonNeeded = goal.overdue || status === "blocked" || status === "missed";
  return (
    <ActionDialog trigger={t("update")} title={t("updateTitle")} description={goal.title} action={updateGoalAction} submitLabel={t("save")} cancelLabel={t("cancel")}>
      <input type="hidden" name="goalId" value={goal.id} />
      <Field label={t("status")}>
        {(p) => (
          <Select {...p} name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {GOAL_STATUSES.map((s) => <option key={s} value={s}>{tg(s)}</option>)}
          </Select>
        )}
      </Field>
      <Field label={t("lateReason")} hint={reasonNeeded ? t("reasonNeeded") : t("reasonOptional")}>
        {(p) => <Textarea {...p} name="lateReason" rows={2} className="min-h-[72px]" defaultValue={goal.lateReason ?? ""} required={reasonNeeded && !goal.lateReason} placeholder={t("reasonHint")} />}
      </Field>
    </ActionDialog>
  );
}

/** Add a goal: what, how success is measured, priority, due date and the estimate (a range, not a promise). */
export function AddGoalDialog({ cycleId, employeeId, defaultDue, variant = "primary", size = "sm", block }: { cycleId: string; employeeId: string; defaultDue: string; variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  const t = useTranslations("goalForm");
  return (
    <ActionDialog trigger={t("add")} triggerVariant={variant} triggerSize={size} triggerBlock={block} demo="add-goal" title={t("addTitle")} description={t("addHint")} action={addGoalAction} submitLabel={t("addSubmit")} cancelLabel={t("cancel")}>
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <Field label={t("title")}>{(p) => <Input {...p} name="title" required minLength={3} placeholder={t("titleHint")} />}</Field>
      <Field label={t("metric")}>{(p) => <Input {...p} name="metric" required minLength={3} placeholder={t("metricHint")} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("priority")} labelAside={<InfoTip label={t("priorityInfoLabel")}>{t("priorityInfo")}</InfoTip>}>
          {(p) => (
            <Select {...p} name="priority" defaultValue="medium">
              {(["high", "medium", "low"] as const).map((v) => <option key={v} value={v}>{t(`prio.${v}`)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t("due")}>{(p) => <Input {...p} name="dueDate" type="date" defaultValue={defaultDue} required />}</Field>
        <Field label={t("estimate")} hint={t("estimateHint")}>{(p) => <Input {...p} name="estimateDays" type="number" min={1} max={250} defaultValue={10} required />}</Field>
      </div>
      <div className="flex flex-col gap-2">
        <Checkbox name="isStretch" label={t("stretch")} hint={t("stretchHint")} />
        <Checkbox name="crossTeam" label={t("crossTeam")} hint={t("crossTeamHint")} />
      </div>
    </ActionDialog>
  );
}

/** Change a goal that isn't agreed yet (or was sent back). Saving sends it to the manager again. */
export function EditGoalDialog({ goal, variant = "soft", size = "sm", block }: { goal: { id: string; title: string; metric: string | null; priority: string; due: string | null }; variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  const t = useTranslations("goalForm");
  return (
    <ActionDialog trigger={t("edit")} triggerVariant={variant} triggerSize={size} triggerBlock={block} title={t("editTitle")} description={t("editHint")} action={editGoalAction} submitLabel={t("editSubmit")} cancelLabel={t("cancel")}>
      <input type="hidden" name="goalId" value={goal.id} />
      <Field label={t("title")}>{(p) => <Input {...p} name="title" required minLength={3} defaultValue={goal.title} />}</Field>
      <Field label={t("metric")}>{(p) => <Input {...p} name="metric" required minLength={3} defaultValue={goal.metric ?? ""} placeholder={t("metricHint")} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("priority")} labelAside={<InfoTip label={t("priorityInfoLabel")}>{t("priorityInfo")}</InfoTip>}>
          {(p) => (
            <Select {...p} name="priority" defaultValue={goal.priority}>
              {(["high", "medium", "low"] as const).map((v) => <option key={v} value={v}>{t(`prio.${v}`)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t("due")}>{(p) => <Input {...p} name="dueDate" type="date" defaultValue={goal.due ?? ""} required />}</Field>
      </div>
    </ActionDialog>
  );
}
