"use client";

import { useTranslations } from "next-intl";
import { ActionDialog, Field, Select } from "@/shared/ui";
import { setDevelopThresholdAction } from "@/features/cycles/actions";

const STEPS = [2, 2.5, 3, 3.5, 4, 4.5];

/** HR changes the "to work on" line for the whole cycle (everyone, not just this person). */
export function ThresholdDialog({ cycleId, cycleName, value }: { cycleId: string; cycleName: string; value: number }) {
  const t = useTranslations("people.standout");
  return (
    <ActionDialog
      trigger={t("change")}
      triggerVariant="ghost"
      title={t("changeTitle")}
      description={t("changeHint", { cycle: cycleName })}
      action={setDevelopThresholdAction}
      submitLabel={t("save")}
      cancelLabel={t("cancel")}
    >
      <input type="hidden" name="cycleId" value={cycleId} />
      <Field label={t("below")}>
        {(p) => (
          <Select {...p} name="value" defaultValue={value.toFixed(1)}>
            {STEPS.map((v) => (
              <option key={v} value={v.toFixed(1)}>{v.toFixed(1)}</option>
            ))}
          </Select>
        )}
      </Field>
    </ActionDialog>
  );
}
