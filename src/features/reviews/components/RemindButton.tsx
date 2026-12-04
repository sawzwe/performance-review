"use client";

import { useActionState } from "react";
import { Badge } from "@/shared/ui";
import { SubmitButton } from "@/shared/ui/forms";
import { remindAction } from "@/features/cycles/actions";

/** Sends one reminder, then turns into a "Reminded" badge in place (no layout jump). */
export function RemindButton({ cycleId, reviewerId, message, label, doneLabel, alreadyLabel }: { cycleId: string; reviewerId: string; message: string; label: string; doneLabel: string; alreadyLabel?: string }) {
  const [state, action] = useActionState(remindAction, null);
  if (state?.ok) return <Badge tone="success">{doneLabel}</Badge>;
  if (alreadyLabel) return <Badge>{alreadyLabel}</Badge>;
  return (
    <form action={action} title={state?.error}>
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="reviewerId" value={reviewerId} />
      <input type="hidden" name="message" value={message} />
      <SubmitButton variant="ghost" size="sm">{label}</SubmitButton>
    </form>
  );
}
