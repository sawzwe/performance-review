"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, Badge, cx } from "@/shared/ui";
import { switchPersonaAction } from "../actions";

type Item = { code: string; name: string; email: string; roleLabel: string; role: string; note: string };

/** Demo-only menu in the top bar: see the app as another person from the story. */
export function ViewAsMenu({ items, currentEmail, label, heading, hint, placement = "down", block }: { items: Item[]; currentEmail: string; label: string; heading: string; hint: string; placement?: "down" | "up"; block?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className={cx("btn btn-secondary btn-sm", block && "btn-block")}
      >
        <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-info" />
        {label}
      </button>
      {open && (
        <div className={cx("absolute z-30 w-[min(92vw,380px)] rounded-xl bg-surface p-2 shadow-pop", placement === "up" ? "bottom-full left-0 mb-3" : "right-0 mt-3")}>
          <div className="px-3 pt-2 pb-2">
            <p className="t-h3">{heading}</p>
            <p className="t-small text-ink-3">{hint}</p>
          </div>
          <ul className="max-h-[60vh] space-y-1 overflow-y-auto">
            {items.map((p) => {
              const current = p.email === currentEmail;
              return (
                <li key={p.code}>
                  <form action={switchPersonaAction} onSubmit={() => setPending(p.code)}>
                    <input type="hidden" name="code" value={p.code} />
                    <button
                      disabled={current || pending !== null}
                      aria-current={current || undefined}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors",
                        current ? "bg-brand-soft" : "hover:bg-sunken disabled:opacity-60",
                      )}
                    >
                      <Avatar name={p.name} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-extrabold">{p.name}</span>
                        <span className="t-small block text-ink-3">{p.note}</span>
                      </span>
                      {pending === p.code ? <span className="spinner text-ink-3" aria-hidden /> : <Badge tone={p.role === "hr" ? "brand" : p.role === "manager" ? "info" : "neutral"}>{p.roleLabel}</Badge>}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
