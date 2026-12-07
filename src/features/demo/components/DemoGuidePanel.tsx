"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal, useFormStatus } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, buttonClass, cx } from "@/shared/ui";
import { switchPersonaAction } from "@/features/auth/actions";
import { demoSkipAction } from "../actions";
import { clearStory, GUIDE_EVENT } from "../storage";
import type { Skip } from "../guide";

type Person = { code: string; name: string; isMe: boolean };

/* ---------- what this browser remembers: guide folded, scenes seen, tips dismissed ---------- */

/** Steps that always open with a scene card, even when the same person carries on. */
const CHAPTERS = new Set(["fairness", "startCalibration", "publish"]);
const EVENT = GUIDE_EVENT;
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
 * - a pill at the top right: the step, and the one thing to do next (switch person, go to
 *   the page, or press the button). Hover it for the details.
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
  skip,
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
  /** The next thing is other people's work: offer "Skip ahead". */
  skip?: Skip;
  labels: { guide: string; stepOf: string; you: string; switchTo: string; goThere: string; hide: string; show: string; more: string; letsGo: string; gotIt: string; replay: string; youAre: string; skip: string; switchPerson: string; turnOf: string; notNow: string };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const open = useStored("demoGuide") !== "closed";
  const sceneSeen = useStored(`demoScene:${stepKey}`) === "1";
  const tipDismissed = useStored(`demoTip:${stepKey}`) === "1";
  const mine = !skip && (!who || who.isMe);
  const here = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const selector = targets.map((t) => `[data-demo="${t}"]`).join(",");
  // A scene card opens a new chapter: when the story moves to a different person, or a big
  // stage starts (fairness, calibration, publish). Smaller steps go straight to the pointer.
  const lastWho = useStored("demoLastWho");
  const showScene = open && !!who && who.isMe && !sceneSeen && (lastWho !== who.code || CHAPTERS.has(stepKey));
  const pointerOn = open && mine && here && !showScene && !tipDismissed && !!selector;
  // Your part is done and someone else is next (or the people you don't play): say so in
  // the middle of the screen, with the one button that carries on. Once per step.
  const handoffSeen = useStored(`demoHandoff:${stepKey}`) === "1";
  const showHandoff = open && !handoffSeen && (!!skip || (!!who && !who.isMe));
  // The end of the year: one card to say so, and where to look.
  const showFinale = open && !handoffSeen && !who && !skip;
  // The details open on hover (or a tap on the arrow, for touch screens).
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const expanded = hover || pinned;

  const switchForm = (p: Person, label: string, primary?: boolean, next?: string, block?: boolean, onSubmit?: () => void) => (
    <form key={p.code} action={switchPersonaAction} onSubmit={onSubmit}>
      <input type="hidden" name="code" value={p.code} />
      {next && <input type="hidden" name="next" value={next} />}
      <button className={cx(buttonClass({ variant: primary ? "primary" : "secondary", size: "sm" }), "rounded-full", block && "w-full")}>{label}</button>
    </form>
  );

  // The one thing to do next, right in the pill: switch person, go to the page, or press the button.
  const cta = skip ? (
    <form action={demoSkipAction}>
      <input type="hidden" name="kind" value={skip} />
      <SkipButton label={labels.skip} />
    </form>
  ) : !who ? (
    <button type="button" onClick={() => setPinned((v) => !v)} className={cx(buttonClass({ variant: "primary", size: "sm" }), "rounded-full")}>
      {labels.switchPerson}
    </button>
  ) : who && !who.isMe ? (
    switchForm(who, labels.switchTo, true, href)
  ) : !here ? (
    <Link href={href} className={cx(buttonClass({ variant: "primary", size: "sm" }), "rounded-full")}>
      {labels.goThere}
    </Link>
  ) : (
    <span className="rounded-full bg-brand/20 px-3 py-1.5 text-[13px] font-extrabold whitespace-nowrap text-brand">{labels.you}</span>
  );

  return (
    <>
      {/* The button to press blinks, once you're the right person on the right page. */}
      {open && mine && selector && (
        <style>{`${selector}{outline:3px solid var(--color-info);outline-offset:3px;animation:demo-pulse 1.6s ease-in-out infinite}@keyframes demo-pulse{50%{outline-color:transparent}}`}</style>
      )}

      {showHandoff && (
        <Modal labelledBy="demo-handoff-title">
          <Progress n={n} total={total} wide />
          <p className="t-small mt-3 font-extrabold text-ink-3">{labels.stepOf}</p>
          {who && !skip ? (
            <>
              <div className="mt-4 flex items-center gap-3">
                <Avatar name={who.name} size={48} />
                <div className="min-w-0 leading-tight">
                  <h2 id="demo-handoff-title" className="t-h2">{labels.turnOf}</h2>
                  <p className="t-small mt-0.5 text-ink-3">{texts.whoLine}</p>
                </div>
              </div>
              <p className="t-body mt-4 font-bold">{texts.title}</p>
              <p className="t-body mt-1 text-ink-2">{texts.scene}</p>
              {/* This card already set the scene, so after switching it goes straight to the pointer. */}
              <div className="mt-5">
                {switchForm(who, labels.switchTo, true, href, true, () => {
                  write(`demoScene:${stepKey}`, "1");
                  write("demoLastWho", who.code);
                })}
              </div>
            </>
          ) : (
            <>
              <h2 id="demo-handoff-title" className="t-h2 mt-3">{texts.title}</h2>
              <p className="t-body mt-1 text-ink-2">{texts.body}</p>
              <form action={demoSkipAction} className="mt-5">
                <input type="hidden" name="kind" value={skip} />
                <SkipButton label={labels.skip} block />
              </form>
            </>
          )}
          <button type="button" onClick={() => write(`demoHandoff:${stepKey}`, "1")} className="t-small mt-3 w-full py-1 font-bold text-ink-3 hover:text-ink">
            {labels.notNow}
          </button>
        </Modal>
      )}

      {showFinale && (
        <Modal labelledBy="demo-finale-title">
          <Progress n={n} total={total} wide />
          <p className="t-small mt-3 font-extrabold text-ink-3">{labels.stepOf}</p>
          <h2 id="demo-finale-title" className="t-h2 mt-3">{texts.title}</h2>
          <p className="t-body mt-1 text-ink-2">{texts.scene}</p>
          <p className="t-body mt-3 font-bold">{texts.body}</p>
          <div className="mt-5 grid grid-cols-3 gap-2">{people.map((p) => switchForm(p, p.name, !p.isMe, undefined, true, () => write(`demoHandoff:${stepKey}`, "1")))}</div>
          <button type="button" onClick={() => write(`demoHandoff:${stepKey}`, "1")} className="t-small mt-3 w-full py-1 font-bold text-ink-3 hover:text-ink">
            {labels.notNow}
          </button>
        </Modal>
      )}

      {showScene && (
        <SceneCard
          n={n}
          total={total}
          texts={texts}
          who={who!}
          labels={labels}
          onGo={() => {
            if (!here) router.push(href);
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
        />
      )}

      {/* Floats at the top right of the page and stays there while you scroll. */}
      <aside aria-label={labels.guide} className="pointer-events-none sticky top-2 z-40 flex justify-end px-1 pt-1 sm:px-2">
        {open ? (
          <div className="pointer-events-auto relative w-full sm:w-auto" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
            <div className="flex w-full items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-white shadow-pop ring-4 ring-brand/15">
              <span className="hidden shrink-0 flex-col gap-1 sm:flex">
                <span className="text-[12px] leading-none font-extrabold text-white/60">{labels.stepOf}</span>
                <Progress n={n} total={total} dark />
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold sm:flex-none">{texts.title}</span>
              {cta}
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={labels.more}
                onClick={() => setPinned((v) => !v)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
              >
                <svg aria-hidden viewBox="0 0 16 16" className={cx("h-4 w-4 transition-transform", expanded && "rotate-180")}>
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            {expanded && (
              <div className="absolute top-full right-0 w-[min(calc(100vw-1.5rem),340px)] pt-2">
                <div className="rounded-xl bg-ink p-4 text-white shadow-pop">
                  <p className="text-[15px] leading-relaxed text-white/90">{texts.body}</p>
                  {!who && !skip && <div className="mt-3 grid grid-cols-3 gap-1.5">{people.map((p) => switchForm(p, p.name, !p.isMe, undefined, true))}</div>}
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                    <button type="button" onClick={clearStory} className="t-small font-bold text-white/70 underline underline-offset-2 hover:text-white">
                      {labels.replay}
                    </button>
                    <button type="button" onClick={() => write("demoGuide", "closed")} className="t-small font-bold text-white/70 hover:text-white">
                      {labels.hide}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => write("demoGuide", "open")} className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-extrabold text-white shadow-pop">
            <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />
            {labels.show} · {labels.stepOf}
          </button>
        )}
      </aside>
    </>
  );
}

/** Skipping runs other people's work and signs you in as HR, so it shows it's busy. */
function SkipButton({ label, block }: { label: string; block?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={cx(buttonClass({ variant: "primary", size: block ? "md" : "sm" }), block ? "w-full" : "rounded-full")}>
      {pending ? "…" : label}
    </button>
  );
}

function Progress({ n, total, dark, wide }: { n: number; total: number; dark?: boolean; wide?: boolean }) {
  return (
    <span aria-hidden className="flex gap-0.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx("h-1.5 rounded-full", wide ? "flex-1" : "w-3", i < n ? "bg-brand" : dark ? "bg-white/20" : "bg-line")} />
      ))}
    </span>
  );
}

/** A centred card over a dimmed page: scene cards and hand-overs. */
function Modal({ labelledBy, children }: { labelledBy: string; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={labelledBy} className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
      <div className="w-[min(100%,420px)] rounded-xl bg-surface p-6 text-ink shadow-pop">{children}</div>
    </div>
  );
}

/** A new chapter: who you are now, what's happening, what to do. Once per step. */
function SceneCard({ n, total, texts, who, labels, onGo }: { n: number; total: number; texts: GuideTexts; who: Person; labels: { stepOf: string; letsGo: string; youAre: string }; onGo: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="demo-scene-title" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
      <div className="w-[min(100%,420px)] rounded-xl bg-surface p-6 text-ink shadow-pop">
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < n ? "bg-brand" : "bg-line")} />
          ))}
        </div>
        <p className="t-small mt-3 font-extrabold text-ink-3">{labels.stepOf}</p>
        {texts.welcome && <p className="t-body mt-1 text-ink-2">{texts.welcome}</p>}
        <div className="mt-4 flex items-center gap-3">
          <Avatar name={who.name} size={40} />
          <div className="min-w-0 leading-tight">
            <p className="t-small text-ink-3">{labels.youAre}</p>
            <p className="font-extrabold">{texts.whoLine}</p>
          </div>
        </div>
        <h2 id="demo-scene-title" className="t-h2 mt-5">{texts.title}</h2>
        <p className="t-body mt-1 text-ink-2">{texts.scene}</p>
        <p className="t-body mt-3 font-bold">{texts.body}</p>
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
function Pointer({ selectors, stepOf, action, gotIt, onDismiss }: { selectors: string[]; stepOf: string; action: string; gotIt: string; onDismiss: () => void }) {
  const key = selectors.join(",");
  const [rect, setRect] = useState<DOMRect | null>(null);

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
        // Fully into view, also sideways (a button at the end of a wide table can sit half hidden).
        el.scrollIntoView({ block: r.top < 80 || r.bottom > window.innerHeight - 80 ? "center" : "nearest", inline: "nearest", behavior: "smooth" });
      }
      const r = el && !dialogOpen ? el.getBoundingClientRect() : null;
      setRect(r);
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
    <div role="status" style={style} className="fixed z-50 rounded-xl bg-info px-4 pt-3.5 pb-4 text-white shadow-pop">
      <span aria-hidden style={{ left: arrowX - 7 }} className={cx("absolute h-3.5 w-3.5 rotate-45 bg-info", below ? "-top-1.5" : "-bottom-1.5")} />
      <p className="t-small font-extrabold text-white/80">{stepOf}</p>
      <p className="mt-0.5 text-[15px] leading-snug font-extrabold">{action}</p>
      <button type="button" onClick={onDismiss} className="t-small mt-3 block font-bold text-white/85 underline underline-offset-2 hover:text-white">
        {gotIt}
      </button>
    </div>,
    document.body,
  );
}
