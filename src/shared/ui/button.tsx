import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "soft" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

/** Class names for anything that should look like a button (e.g. a <Link>). */
export function buttonClass({ variant = "primary", size = "md", block = false }: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}) {
  return cx("btn", `btn-${variant}`, size !== "md" && `btn-${size}`, block && "btn-block");
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

/** Pressable button with a solid "lip" that it sinks into on press. */
export function Button({ variant = "primary", size = "md", block, loading, icon, className, children, disabled, type = "button", ...rest }: Props) {
  return (
    <button type={type} className={cx(buttonClass({ variant, size, block }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden /> : icon}
      {children}
    </button>
  );
}
