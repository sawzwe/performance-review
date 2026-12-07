"use client";

import { ActionDialog } from "@/shared/ui/ActionDialog";
import type { ActionResult } from "@/shared/ui/forms";
import { demoResetAction } from "../actions";
import { clearStory } from "../storage";

/**
 * Demo only: wipe everything done so far and start the story again, from any page.
 * Also forgets which scene cards were seen, so the story plays from the first card.
 */
export function DemoResetButton({ labels }: { labels: { trigger: string; title: string; body: string; confirm: string; cancel: string } }) {
  const action = async (prev: ActionResult, form: FormData) => {
    clearStory();
    return demoResetAction(prev, form);
  };
  return (
    <ActionDialog trigger={labels.trigger} triggerVariant="secondary" triggerBlock title={labels.title} action={action} submitLabel={labels.confirm} submitVariant="danger" cancelLabel={labels.cancel}>
      <p className="t-body">{labels.body}</p>
    </ActionDialog>
  );
}
