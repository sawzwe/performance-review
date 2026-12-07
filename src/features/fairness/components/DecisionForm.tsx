"use client";

import { useState } from "react";
import { Input, Textarea, cx } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { decideAction } from "../actions";

type Choice = "accept_suggested" | "keep_raw" | "override";

/** HR's decision on one suggested adjustment. A reason is always required. */
export function DecisionForm({
  cycleId,
  employeeId,
  raw,
  suggested,
  initial,
  labels,
}: {
  cycleId: string;
  employeeId: string;
  raw: string;
  suggested: string;
  initial?: { decision: Choice; final: number; reason: string };
  labels: { accept: string; keep: string; override: string; overrideLabel: string; reason: string; reasonHint: string; save: string };
}) {
  const { state, onSubmit, pending } = useFormAction(decideAction);
  const [choice, setChoice] = useState<Choice>(initial?.decision ?? "accept_suggested");
  const options: { value: Choice; label: string }[] = [
    { value: "accept_suggested", label: labels.accept.replace("{score}", suggested) },
    { value: "keep_raw", label: labels.keep.replace("{score}", raw) },
    { value: "override", label: labels.override },
  ];
  return (
    <PendingContext.Provider value={pending}>
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <fieldset>
        <legend className="sr-only">{labels.override}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <label key={o.value} className="cursor-pointer">
              <input type="radio" name="decision" value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)} className="peer sr-only" />
              <span
                className={cx(
                  "inline-flex h-10 items-center rounded-[12px] px-3.5 text-[14px] font-extrabold transition-[background-color,box-shadow]",
                  "bg-surface shadow-[inset_0_0_0_2px_var(--color-line),0_3px_0_var(--color-line)]",
                  "peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-checked:shadow-[inset_0_0_0_2px_var(--color-brand),0_3px_0_var(--color-brand-lip)]",
                  "peer-focus-visible:outline-3 peer-focus-visible:outline-info/50",
                )}
              >
                {o.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {choice === "override" && (
        <label className="block max-w-[12rem] space-y-1.5">
          <span className="t-small block">{labels.overrideLabel}</span>
          <Input name="override" type="number" step="0.01" min={1} max={5} required defaultValue={initial?.decision === "override" ? initial.final : undefined} />
        </label>
      )}
      <label className="block space-y-1.5">
        <span className="t-small block">{labels.reason}</span>
        <Textarea name="reason" required minLength={5} rows={2} className="min-h-[72px]" defaultValue={initial?.reason} placeholder={labels.reasonHint} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton size="sm" demo="person-decision">{labels.save}</SubmitButton>
        {state?.error && <p role="alert" className="t-small text-danger">{state.error}</p>}
      </div>
    </form>
    </PendingContext.Provider>
  );
}
