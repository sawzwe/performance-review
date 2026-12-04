"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * A small (i) button that shows a short explanation. Tap or click to open,
 * tap outside or press Escape to close. Works the same with a mouse, touch or keyboard.
 */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sunken text-[12px] font-black text-ink-2 shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
      >
        i
      </button>
      {open && (
        <span id={id} role="note" className="t-small absolute top-7 -left-2 z-30 w-[min(16rem,80vw)] rounded-lg bg-ink px-3.5 py-2.5 font-semibold text-white shadow-pop">
          {children}
        </span>
      )}
    </span>
  );
}
