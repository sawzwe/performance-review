"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar, buttonClass, cx } from "@/shared/ui";
import { switchPersonaAction } from "@/features/auth/actions";

type Person = { code: string; name: string; isMe: boolean };

/* ---------- what this browser remembers: guide folded, scenes seen, tips dismissed ---------- */

/** Steps that always open with a scene card, even when the same person carries on. */
const CHAPTERS = new Set(["fairness", "startCalibration", "publish"]);
const EVENT = "demoGuide";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
};
const useStored = (key: string) => useSyncExternalStore(subscribe, () => read(key), () => null);

/** Replay: forget every scene and tip seen, so the story starts again. */
const replay = () => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("demoScene:") || k.startsWith("demoTip:") || k === "demoLastWho")
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
  write("demoGuide", "open");
};

/* ---------- the panel, the scene card and the pointer ---------- */

export type GuideTexts = {
  title: string;
  body: string;
  scene: string;
  action: string;
  whoLine: string;
  welcome: string | null;
};

/**
 * Story mode for the demo. Three layers, all driven by the real state of the cycle:
 * - a scene card when it's your turn: who you are now, what has happened, what to do;
 * - a pointer with an arrow on the exact button to press;
 * - this panel, bottom right: the step, who's next (one click to switch) and where.
 */
export function DemoGuidePanel({
  stepKey,
  n,
  total,
  texts,
  who,
  href,
  targets,
  people,
  labels,
}: {
  stepKey: string;
  n: number;
  total: number;
  texts: GuideTexts;
  who: Person | null;
  href: string;
  targets: string[];
  people: Person[];
  labels: { guide: string; stepOf: string; you: string; youGo: string; switchTo: string; goThere: string; hide: string; show: string; cast: string; letsGo: string; gotIt: string; replay: string; youAre: string; whatToDo: string };
}) {
  const pathname = usePathname();
  const open = useStored("demoGuide") !== "closed";
  const sceneSeen = useStored(`demoScene:${stepKey}`) === "1";
  const tipDismissed = useStored(`demoTip:${stepKey}`) === "1";
  const mine = !who || who.isMe;
  const here = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const selector = targets.map((t) => `[data-demo="${t}"]`).join(",");
  // A scene card opens a new chapter: when the story moves to a different person, or a big
  // stage starts (fairness, calibration, publish). Smaller steps go straight to the pointer.
  const lastWho = useStored("demoLastWho");
  const showScene = open && !!who && who.isMe && !sceneSeen && (lastWho !== who.code || CHAPTERS.has(stepKey));
  // When the button to press sits where the panel is (bottom right), the panel moves left.
  const [moveLeft, setMoveLeft] = useState(false);
  const pointerOn = open && mine && here && !showScene && !tipDismissed && !!selector;

  const switchForm = (p: Person, label: string, primary?: boolean, next?: string) => (
    <form key={p.code} action={switchPersonaAction}>
      <input type="hidden" name="code" value={p.code} />
      {next && <input type="hidden" name="next" value={next} />}
      <button className={cx(buttonClass({ variant: primary ? "primary" : "secondary", size: "sm" }), "w-full")}>{label}</button>
    </form>
  );

  return (
    <>
      {/* The button to press blinks, once you're the right person on the right page. */}
      {open && mine && selector && (
        <style>{`${selector}{outline:3px solid var(--color-info);outline-offset:3px;animation:demo-pulse 1.6s ease-in-out infinite}@keyframes demo-pulse{50%{outline-color:transparent}}`}</style>
      )}

      {showScene && (
        <SceneCard
          n={n}
          total={total}
          texts={texts}
          who={who!}
          labels={labels}
          onGo={() => {
            write(`demoScene:${stepKey}`, "1");
            write("demoLastWho", who!.code);
          }}
        />
      )}

      {pointerOn && (
        <Pointer
          selectors={targets.map((t) => `[data-demo="${t}"]`)}
          stepOf={labels.stepOf}
          action={texts.action}
          gotIt={labels.gotIt}
          onDismiss={() => write(`demoTip:${stepKey}`, "1")}
          onRect={(r) => setMoveLeft(!!r && r.right > window.innerWidth - 400 && r.bottom > window.innerHeight - 420)}
        />
      )}

      <aside aria-label={labels.guide} className={cx("fixed bottom-3 z-40 w-[min(calc(100vw-1.5rem),360px)] sm:bottom-5", pointerOn && moveLeft ? "left-3 sm:left-5 md:left-[18.5rem]" : "right-3 sm:right-5")}>
        {open ? (
          <div className="rounded-xl bg-ink p-4 text-white shadow-pop">
            <div className="flex items-center gap-2">
              <p className="t-small flex-1 font-extrabold text-white/70">
                {labels.guide} · {labels.stepOf}
              </p>
              <button type="button" onClick={() => write("demoGuide", "closed")} className="t-small rounded-full px-2 py-1 font-bold text-white/70 hover:bg-white/10 hover:text-white">
                {labels.hide}
              </button>
            </div>
            <div aria-hidden className="mt-2 flex gap-1">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < n ? "bg-brand" : "bg-white/20")} />
              ))}
            </div>
            <p className="mt-3 text-[17px] leading-snug font-extrabold">{texts.title}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-white/85">{texts.body}</p>
            <div className="mt-3 space-y-2">
              {who && !who.isMe && switchForm(who, labels.switchTo, true, href)}
              {who && who.isMe && <p className="text-[14px] font-bold text-brand">{here ? labels.you : labels.youGo}</p>}
              {mine && !here && (
                <Link href={href} className={cx(buttonClass({ variant: "primary", size: "sm" }), "w-full")}>
                  {labels.goThere}
                </Link>
              )}
              {!who && <div className="grid grid-cols-3 gap-1.5">{people.map((p) => switchForm(p, p.name, !p.isMe))}</div>}
            </div>
            <div className="mt-3 flex items-start justify-between gap-3 border-t border-white/15 pt-2">
              <p className="t-small text-white/60">{labels.cast}</p>
              <button type="button" onClick={replay} className="t-small shrink-0 font-bold text-white/70 underline underline-offset-2 hover:text-white">
                {labels.replay}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => write("demoGuide", "open")} className="ml-auto flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[14px] font-extrabold text-white shadow-pop">
            <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />
            {labels.show} · {labels.stepOf}
          </button>
        )}
      </aside>
    </>
  );
}

/** Your turn: who you are now, what has happened so far, and what to do. Once per step. */
function SceneCard({ n, total, texts, who, labels, onGo }: { n: number; total: number; texts: GuideTexts; who: Person; labels: { stepOf: string; letsGo: string; youAre: string; whatToDo: string }; onGo: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="demo-scene-title" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
      <div className="w-[min(100%,480px)] rounded-xl bg-surface p-6 text-ink shadow-pop">
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < n ? "bg-brand" : "bg-line")} />
          ))}
        </div>
        <p className="t-small mt-3 font-extrabold text-ink-3">{labels.stepOf}</p>
        {texts.welcome && <p className="t-body mt-2 text-ink-2">{texts.welcome}</p>}
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-sunken p-3">
          <Avatar name={who.name} size={44} />
          <div className="min-w-0">
            <p className="t-small text-ink-3">{labels.youAre}</p>
            <p className="font-extrabold">{texts.whoLine}</p>
          </div>
        </div>
        <h2 id="demo-scene-title" className="t-h2 mt-4">{texts.title}</h2>
        <p className="t-body mt-1 text-ink-2">{texts.scene}</p>
        <p className="t-small mt-4 font-extrabold text-ink-3">{labels.whatToDo}</p>
        <p className="t-body mt-1">{texts.body}</p>
        <button type="button" autoFocus onClick={onGo} className={cx(buttonClass({ variant: "primary" }), "mt-5 w-full")}>
          {labels.letsGo}
        </button>
      </div>
    </div>
  );
}

/**
 * A speech bubble with an arrow, next to the first visible button to press. It waits for
 * the page to load the button, follows it on scroll and resize, and steps aside while a
 * dialog is open.
 */
function Pointer({ selectors, stepOf, action, gotIt, onDismiss, onRect }: { selectors: string[]; stepOf: string; action: string; gotIt: string; onDismiss: () => void; onRect: (r: DOMRect | null) => void }) {
  const key = selectors.join(",");
  const [rect, setRect] = useState<DOMRect | null>(null);
  const onRectRef = useRef(onRect);
  useEffect(() => {
    onRectRef.current = onRect;
  });

  useEffect(() => {
    let timer = 0;
    let scrolled = false;
    const tick = () => {
      // Targets in order of priority: the first one visible on the page wins.
      let el: HTMLElement | null = null;
      for (const sel of key.split(",")) {
        el = [...document.querySelectorAll<HTMLElement>(sel)].find((x) => x.offsetParent !== null) ?? null;
        if (el) break;
      }
      const dialogOpen = !!document.querySelector("dialog[open]");
      if (el && !scrolled) {
        // Bring the button into view once, when the pointer first finds it.
        scrolled = true;
        const r = el.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const r = el && !dialogOpen ? el.getBoundingClientRect() : null;
      setRect(r);
      onRectRef.current(r);
      timer = window.setTimeout(tick, 250);
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [key]);

  if (!rect) return null;
  const W = 280;
  const below = rect.bottom + 150 < window.innerHeight || rect.top < 170;
  const left = Math.min(Math.max(12, rect.left + rect.width / 2 - W / 2), window.innerWidth - W - 12);
  const arrowX = Math.min(Math.max(16, rect.left + rect.width / 2 - left), W - 16);
  const style: React.CSSProperties = below ? { top: rect.bottom + 14, left, width: W } : { top: rect.top - 14, left, width: W, transform: "translateY(-100%)" };

  return createPortal(
    <div role="status" style={style} className="fixed z-50 rounded-xl bg-info p-3.5 text-white shadow-pop">
      <span aria-hidden style={{ left: arrowX - 7 }} className={cx("absolute h-3.5 w-3.5 rotate-45 bg-info", below ? "-top-1.5" : "-bottom-1.5")} />
      <p className="t-small font-extrabold text-white/80">{stepOf}</p>
      <p className="mt-0.5 text-[15px] leading-snug font-extrabold">{action}</p>
      <button type="button" onClick={onDismiss} className="t-small mt-2 font-bold text-white/85 underline underline-offset-2 hover:text-white">
        {gotIt}
      </button>
    </div>,
    document.body,
  );
}
