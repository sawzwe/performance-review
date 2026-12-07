"use client";

import { Textarea, cx } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { decideTeamAction } from "../actions";

/** One decision for a flagged manager's whole team, with one reason. */
export function TeamDecision({
  cycleId,
  reviewerId,
  initial,
  labels,
}: {
  cycleId: string;
  reviewerId: string;
  initial?: { decision: "accept_suggested" | "keep_raw"; reason: string };
  labels: { legend: string; correct: string; keep: string; reason: string; reasonHint: string; save: string };
}) {
  const { state, onSubmit, pending } = useFormAction(decideTeamAction);
  const pill = cx(
    "inline-flex h-10 items-center rounded-[12px] px-3.5 text-[14px] font-extrabold transition-[background-color,box-shadow]",
    "bg-surface shadow-[inset_0_0_0_2px_var(--color-line),0_3px_0_var(--color-line)]",
    "peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-checked:shadow-[inset_0_0_0_2px_var(--color-brand),0_3px_0_var(--color-brand-lip)]",
    "peer-focus-visible:outline-3 peer-focus-visible:outline-info/50",
  );
  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} className="space-y-3">
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="reviewerId" value={reviewerId} />
        <fieldset>
          <legend className="t-small mb-2 text-ink">{labels.legend}</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["accept_suggested", labels.correct],
                ["keep_raw", labels.keep],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="cursor-pointer">
                <input type="radio" name="decision" value={value} required defaultChecked={initial?.decision === value} className="peer sr-only" />
                <span className={pill}>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1.5">
          <span className="t-small block">{labels.reason}</span>
          <Textarea name="reason" required minLength={5} rows={2} className="min-h-[72px]" defaultValue={initial?.reason} placeholder={labels.reasonHint} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton size="sm" demo="team-decision">{labels.save}</SubmitButton>
          {state?.error && <p role="alert" className="t-small text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="t-small text-success">{state.message}</p>}
        </div>
      </form>
    </PendingContext.Provider>
  );
}
