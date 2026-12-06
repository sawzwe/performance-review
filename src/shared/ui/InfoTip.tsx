"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A small (i) button that shows a short explanation. Tap or click to open,
 * tap outside, scroll or press Escape to close. Works the same with a mouse, touch or keyboard.
 * The bubble is positioned on the screen (fixed), so a scrolling table or card can't clip it.
 */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const open = pos !== null;
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    // The bubble lives in <body> (a portal), so clicks inside it count as "inside" too.
    const away = (e: Event) => { const n = e.target as Node; if (!ref.current?.contains(n) && !document.getElementById(id)?.contains(n)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, id]);
  const toggle = (el: HTMLElement) => {
    if (open) return setPos(null);
    const r = el.getBoundingClientRect();
    const width = Math.min(256, window.innerWidth * 0.8);
    const left = Math.max(8, Math.min(r.left - 8, window.innerWidth - width - 8));
    // Open below, or above when the button is in the lower half of the screen.
    setPos(r.top > window.innerHeight / 2 ? { bottom: window.innerHeight - r.top + 8, left } : { top: r.bottom + 8, left });
  };
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(e.currentTarget); }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sunken text-[12px] font-black text-ink-2 shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
      >
        i
      </button>
      {pos &&
        createPortal(
        <span id={id} role="note" style={{ top: pos.top, bottom: pos.bottom, left: pos.left }} className="t-small fixed z-50 w-[min(16rem,80vw)] rounded-lg bg-ink px-3.5 py-2.5 text-left font-semibold whitespace-normal text-white normal-case shadow-pop">
          {children}
        </span>,
        document.body,
      )}
    </span>
  );
}
