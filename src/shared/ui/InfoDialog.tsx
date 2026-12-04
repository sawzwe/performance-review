"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "./button";

/** A text button that opens a short read-only explainer in a dialog (e.g. "How it works"). */
export function InfoDialog({ trigger, title, close, children }: { trigger: ReactNode; title: ReactNode; close: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="t-small inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 font-bold text-brand-ink hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-soft text-[12px] font-black">?</span>
        {trigger}
      </button>
      <dialog
        ref={ref}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(92vw,480px)] rounded-xl bg-surface p-0 text-left text-ink shadow-pop backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
      >
        <div className="space-y-4 p-6">
          <h2 className="t-h2">{title}</h2>
          {children}
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => ref.current?.close()}>{close}</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
