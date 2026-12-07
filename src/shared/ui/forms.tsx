"use client";

import { createContext, startTransition, useActionState, useContext, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { cx } from "./cx";

export type ActionResult = { ok: boolean; message?: string; error?: string } | null;
export type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const Pending = createContext(false);

/**
 * Runs a server action from a form without React's automatic form reset,
 * so what someone typed stays put when the server says no. Reset on success yourself if needed.
 */
export function useFormAction(action: FormAction) {
  const [state, run, pending] = useActionState(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => run(data));
  };
  return { state, onSubmit, pending };
}

/** Submit button that shows a spinner while its form's server action runs. */
export function SubmitButton({ children, variant = "primary", size = "md", block, className, name, value, disabled, demo }: { children: ReactNode; variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string; name?: string; value?: string; disabled?: boolean; /** Marks the button for the demo guide's highlight. */ demo?: string }) {
  const status = useFormStatus().pending;
  const ctx = useContext(Pending);
  const pending = status || ctx;
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} aria-busy={pending || undefined} data-demo={demo} className={cx(buttonClass({ variant, size, block }), className)}>
      {pending && <span className="spinner" aria-hidden />}
      {children}
    </button>
  );
}

/** A form bound to a server action that shows the action's success or error message inline. */
export function ActionForm({ action, children, className }: { action: FormAction; children: ReactNode; className?: string }) {
  const { state, onSubmit, pending } = useFormAction(action);
  return (
    <Pending.Provider value={pending}>
      <form onSubmit={onSubmit} className={className}>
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
    </Pending.Provider>
  );
}

export { Pending as PendingContext };
