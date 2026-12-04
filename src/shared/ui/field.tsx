import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";

/**
 * Label + control + hint/error. Pass the control as a render function so ids and
 * aria attributes are wired for you:
 *   <Field label="Email" error={err}>{(p) => <Input {...p} name="email" />}</Field>
 */
export function Field({
  label,
  labelAside,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  /** Something beside the label, e.g. an InfoTip (kept outside the <label> so it stays its own control). */
  labelAside?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cx("space-y-1.5", className)}>
      {labelAside ? (
        <span className="flex items-center gap-1.5">
          <label htmlFor={id} className="t-small block text-ink">{label}</label>
          {labelAside}
        </span>
      ) : (
        <label htmlFor={id} className="t-small block text-ink">{label}</label>
      )}
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {error ? (
        <p id={`${id}-error`} className="t-small text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="t-small text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx("input", className)} {...rest} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx("input", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx("input", className)} {...rest}>
      {children}
    </select>
  );
}

/** On/off switch built on a real checkbox (keyboard and screen readers work). */
export function Switch({ label, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cx("inline-flex cursor-pointer items-center gap-3", rest.disabled && "cursor-not-allowed opacity-60", className)}>
      <input type="checkbox" className="peer sr-only" {...rest} />
      <span
        aria-hidden
        className="relative h-7 w-12 rounded-full bg-line-strong transition-colors after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-[0_2px_0_rgb(28_29_36/0.15)] after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-info/50"
      />
      <span className="t-body">{label}</span>
    </label>
  );
}

/**
 * 1–5 rating as a row of pressable segments (radio buttons underneath).
 * Used in review forms.
 */
export function ScorePicker({ name, value, labels, disabled, legend }: { name: string; value?: number; labels?: string[]; disabled?: boolean; legend: string }) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-60">
      <legend className="sr-only">{legend}</legend>
      <div className="inline-flex gap-1.5 rounded-lg bg-sunken p-1.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer" title={labels?.[n - 1]}>
            <input type="radio" name={name} value={n} defaultChecked={value === n} className="peer sr-only" />
            <span className="num flex h-10 w-10 items-center justify-center rounded-[11px] text-[15px] font-extrabold text-ink-2 transition-[transform,background-color,box-shadow] duration-100 hover:bg-white peer-checked:bg-brand peer-checked:text-ink peer-checked:shadow-[0_3px_0_var(--color-brand-lip)] peer-focus-visible:outline-3 peer-focus-visible:outline-info/50 active:translate-y-[2px]">
              {n}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
