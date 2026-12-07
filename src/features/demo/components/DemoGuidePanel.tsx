"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClass, cx } from "@/shared/ui";
import { switchPersonaAction } from "@/features/auth/actions";

type Person = { code: string; name: string; isMe: boolean };

const subscribe = (cb: () => void) => {
  window.addEventListener("demoGuide", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("demoGuide", cb);
    window.removeEventListener("storage", cb);
  };
};
const readOpen = () => {
  try {
    return localStorage.getItem("demoGuide") !== "closed";
  } catch {
    return true;
  }
};

/** The demo guide's panel: bottom right, can be folded away. Highlights the button to press. */
export function DemoGuidePanel({
  n,
  total,
  title,
  body,
  who,
  href,
  targets,
  people,
  labels,
}: {
  n: number;
  total: number;
  title: string;
  body: string;
  who: Person | null;
  href: string;
  targets: string[];
  people: Person[];
  labels: { guide: string; stepOf: string; you: string; youGo: string; switchTo: string; goThere: string; hide: string; show: string; cast: string };
}) {
  const pathname = usePathname();
  // Folded or open, remembered in this browser (server render: open).
  const open = useSyncExternalStore(subscribe, readOpen, () => true);
  const toggle = (v: boolean) => {
    try {
      localStorage.setItem("demoGuide", v ? "open" : "closed");
    } catch {}
    window.dispatchEvent(new Event("demoGuide"));
  };
  const mine = !who || who.isMe;
  const here = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const selector = targets.map((t) => `[data-demo="${t}"]`).join(",");

  const switchForm = (p: Person, label: string, primary?: boolean) => (
    <form key={p.code} action={switchPersonaAction}>
      <input type="hidden" name="code" value={p.code} />
      <button className={cx(buttonClass({ variant: primary ? "primary" : "secondary", size: "sm" }), "w-full")}>{label}</button>
    </form>
  );

  return (
    <>
      {/* Point at the button to press, once you're the right person on the right page. */}
      {open && mine && selector && (
        <style>{`${selector}{outline:3px solid var(--color-info);outline-offset:3px;animation:demo-pulse 1.6s ease-in-out infinite}@keyframes demo-pulse{50%{outline-color:transparent}}`}</style>
      )}
      <aside aria-label={labels.guide} className="fixed right-3 bottom-3 z-40 w-[min(calc(100vw-1.5rem),340px)] sm:right-5 sm:bottom-5">
        {open ? (
          <div className="rounded-xl bg-ink p-4 text-white shadow-pop">
            <div className="flex items-center gap-2">
              <p className="t-small flex-1 font-extrabold text-white/70">{labels.guide} · {labels.stepOf}</p>
              <button type="button" onClick={() => toggle(false)} className="t-small rounded-full px-2 py-1 font-bold text-white/70 hover:bg-white/10 hover:text-white">
                {labels.hide}
              </button>
            </div>
            <div aria-hidden className="mt-2 flex gap-1">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < n ? "bg-brand" : "bg-white/20")} />
              ))}
            </div>
            <p className="mt-3 text-[16px] leading-snug font-extrabold">{title}</p>
            <p className="t-small mt-1 text-white/80">{body}</p>
            <div className="mt-3 space-y-2">
              {who && !who.isMe && switchForm(who, labels.switchTo, true)}
              {who && who.isMe && <p className="t-small font-bold text-brand">{here ? labels.you : labels.youGo}</p>}
              {mine && !here && (
                <Link href={href} className={cx(buttonClass({ variant: "primary", size: "sm" }), "w-full")}>
                  {labels.goThere}
                </Link>
              )}
              {!who && (
                <div className="grid grid-cols-3 gap-1.5">
                  {people.map((p) => switchForm(p, p.name, !p.isMe))}
                </div>
              )}
            </div>
            <p className="t-small mt-3 border-t border-white/15 pt-2 text-white/60">{labels.cast}</p>
          </div>
        ) : (
          <button type="button" onClick={() => toggle(true)} className="ml-auto flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[14px] font-extrabold text-white shadow-pop">
            <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />
            {labels.show} · {labels.stepOf}
          </button>
        )}
      </aside>
    </>
  );
}
