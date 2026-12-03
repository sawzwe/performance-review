"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { cx } from "./cx";

export type ActionResult = { ok: boolean; message?: string; error?: string } | null;
export type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Submit button that shows a spinner while its form's server action runs. */
export function SubmitButton({ children, variant = "primary", size = "md", block, className, name, value }: { children: ReactNode; variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={pending || undefined} className={cx(buttonClass({ variant, size, block }), className)}>
      {pending && <span className="spinner" aria-hidden />}
      {children}
    </button>
  );
}

/** A form bound to a server action that shows the action's success or error message inline. */
export function ActionForm({ action, children, className }: { action: FormAction; children: ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error && (
        <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p role="status" className="t-small rounded-lg bg-success-soft px-4 py-3 text-success">
          {state.message}
        </p>
      )}
    </form>
  );
}
