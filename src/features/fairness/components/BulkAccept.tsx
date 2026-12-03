"use client";

import { Dialog, Textarea } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { acceptAllForReviewerAction } from "../actions";

/** Accept every suggestion for one manager's team at once, with one shared reason. */
export function BulkAccept({ cycleId, reviewerId, trigger, title, body, reasonLabel, reasonDefault, confirm, cancel }: { cycleId: string; reviewerId: string; trigger: string; title: string; body: string; reasonLabel: string; reasonDefault: string; confirm: string; cancel: string }) {
  const { state, onSubmit, pending } = useFormAction(acceptAllForReviewerAction);
  return (
    <Dialog trigger={trigger} triggerVariant="soft" title={title} cancelLabel={cancel}>
      <p>{body}</p>
      <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="reviewerId" value={reviewerId} />
        <label className="block space-y-1.5">
          <span className="t-small block text-ink">{reasonLabel}</span>
          <Textarea name="reason" required minLength={5} rows={3} defaultValue={reasonDefault} />
        </label>
        <SubmitButton block>{confirm}</SubmitButton>
        {state?.error && <p role="alert" className="t-small text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="t-small text-success">{state.message}</p>}
      </form>
      </PendingContext.Provider>
    </Dialog>
  );
}
