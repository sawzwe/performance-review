"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./button";
import { cx } from "./cx";
import { PendingContext, SubmitButton, useFormAction, type FormAction } from "./forms";

/**
 * A button that opens a small form in a dialog and runs a server action.
 * Closes itself on success; keeps what was typed and shows the error otherwise.
 */
export function ActionDialog({
  trigger,
  triggerVariant = "soft",
  triggerSize = "sm",
  triggerBlock,
  title,
  description,
  action,
  submitLabel,
  submitVariant,
  cancelLabel,
  children,
  demo,
}: {
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  /** Full width (e.g. the one primary action on a phone). */
  triggerBlock?: boolean;
  title: ReactNode;
  description?: ReactNode;
  action: FormAction;
  submitLabel: string;
  /** e.g. "danger" for something that can't be undone. */
  submitVariant?: ButtonVariant;
  cancelLabel: string;
  children: ReactNode;
  /** Marks the trigger for the demo guide's highlight. */
  demo?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { state, onSubmit, pending } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) ref.current?.close();
  }, [state]);
  return (
    <>
      <Button variant={triggerVariant} size={triggerSize} block={triggerBlock} data-demo={demo} onClick={(e) => { e.stopPropagation(); ref.current?.showModal(); }}>
        {trigger}
      </Button>
      <dialog
        ref={ref}
        onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(92vw,440px)] rounded-xl bg-surface p-0 text-left text-ink shadow-pop backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
      >
        <PendingContext.Provider value={pending}>
          <form onSubmit={onSubmit} className="space-y-4 p-6">
            <div>
              <h2 className="t-h2">{title}</h2>
              {description && <p className="t-small mt-1 text-ink-3">{description}</p>}
            </div>
            {children}
            {state?.error && <p role="alert" className={cx("t-small rounded-lg bg-danger-soft px-4 py-3 text-danger")}>{state.error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => ref.current?.close()}>{cancelLabel}</Button>
              <SubmitButton variant={submitVariant}>{submitLabel}</SubmitButton>
            </div>
          </form>
        </PendingContext.Provider>
      </dialog>
    </>
  );
}
