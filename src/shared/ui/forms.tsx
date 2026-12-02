"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { btn, cx } from "./index";

export type ActionResult = { ok: boolean; message?: string; error?: string } | null;
export type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

export function SubmitButton({ children, variant = "primary", className, name, value }: { children: ReactNode; variant?: keyof typeof btn; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={cx(btn[variant], className)}>
      {pending ? "…" : children}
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
        <p role="alert" className="mt-3 rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p role="status" className="mt-3 rounded-md bg-good-soft px-3 py-2 text-sm text-good">
          {state.message}
        </p>
      )}
    </form>
  );
}
