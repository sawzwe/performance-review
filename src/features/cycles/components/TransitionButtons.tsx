"use client";

import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { advanceCycleAction } from "../actions";

export function TransitionButtons({ cycleId, transitions }: { cycleId: string; transitions: { to: string; label: string }[] }) {
  if (!transitions.length) return null;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {transitions.map((tr, i) => (
        <ActionForm key={tr.to} action={advanceCycleAction} className="max-w-sm">
          <input type="hidden" name="cycleId" value={cycleId} />
          <input type="hidden" name="to" value={tr.to} />
          <SubmitButton variant={i === 0 && tr.to !== "reviewing" ? "primary" : tr.to === "reviewing" && transitions.length > 1 ? "secondary" : "primary"}>{tr.label}</SubmitButton>
        </ActionForm>
      ))}
    </div>
  );
}
