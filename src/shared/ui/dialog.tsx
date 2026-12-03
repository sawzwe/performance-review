"use client";

import { useRef, type ReactNode } from "react";
import { Button, type ButtonVariant } from "./button";

/**
 * Confirmation dialog on the native <dialog> element: focus is trapped, Esc closes,
 * and the page behind is inert. `trigger` is the label of the button that opens it.
 */
export function Dialog({
  trigger,
  triggerVariant = "secondary",
  title,
  children,
  confirm,
  cancelLabel = "Cancel",
}: {
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  title: ReactNode;
  children?: ReactNode;
  /** The action button(s), usually a form with a SubmitButton. */
  confirm?: ReactNode;
  cancelLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant={triggerVariant} onClick={() => ref.current?.showModal()}>
        {trigger}
      </Button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(92vw,440px)] rounded-xl bg-surface p-0 text-ink shadow-pop backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
      >
        <div className="p-6">
          <h2 className="t-h2">{title}</h2>
          {children && <div className="t-body mt-2 text-ink-2">{children}</div>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => ref.current?.close()}>
              {cancelLabel}
            </Button>
            {confirm}
          </div>
        </div>
      </dialog>
    </>
  );
}
