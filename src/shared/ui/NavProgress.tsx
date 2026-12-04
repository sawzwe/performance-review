"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const START = "ridge:nav-start";

/** Call before a navigation that isn't a plain link click (e.g. router.push from a table row). */
export function navStart() {
  window.dispatchEvent(new Event(START));
}

/**
 * A thin bar across the top of the screen while a page loads: starts the moment you tap a
 * link (or a row), creeps forward while waiting, then fills and fades when the page arrives.
 * Works with the skeletons (what's coming) and button spinners (what you tapped).
 */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);

  const finish = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    if (timer.current) clearInterval(timer.current);
    if (safety.current) clearTimeout(safety.current);
    setWidth(100);
    setTimeout(() => {
      setVisible(false);
      setWidth(0);
    }, 250);
  }, []);

  useEffect(() => {
    const begin = () => {
      if (active.current) return;
      active.current = true;
      setVisible(true);
      setWidth(12);
      timer.current = setInterval(() => setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w)), 200);
      safety.current = setTimeout(() => finish(), 12_000); // never hang forever
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page (or just a #hash)
      begin();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(START, begin);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(START, begin);
    };
  }, [finish]);

  // The new page (path or filters) has arrived: fill up and fade out.
  useEffect(() => finish(), [path, search, finish]);


  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div
        className="h-full rounded-r-full bg-brand shadow-[0_0_8px_var(--color-brand)] transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none"
        style={{ width: `${width}%`, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
