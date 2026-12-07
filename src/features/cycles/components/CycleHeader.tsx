import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cx } from "@/shared/ui";
import { getCycleProgress, getPendingDecisions } from "../progress.service";
import { nextForHr, nextForManager, type Next } from "../next";
import { NextBar } from "./NextBar";

type HrStep = "collect" | "fairness" | "calibrate";
type ManagerStep = "write" | "calibrate";

type Step = { key: string; label: string; meta: string; href?: string; done: boolean };

/**
 * Header for every page of the review cycle: the title, the cycle name, and the steps
 * in order. The steps really are a sequence, so they're numbered. Each step links to its
 * page and says what is left there, so HR (or a manager) can see the flow at a glance.
 */
export async function CycleHeader(
  props: { viewerId: string } & ({ variant: "hr"; active: HrStep } | { variant: "manager"; active: ManagerStep }),
) {
  const t = await getTranslations("cycle");
  const p = await getCycleProgress(props.viewerId);
  if (!p) return null;
  const status = p.cycle.status;
  const after = (s: string[]) => s.includes(status);

  let steps: Step[];
  let next: Next;
  if (props.variant === "hr") {
    const pending = await getPendingDecisions();
    next = nextForHr({ status, missing: p.missing, pending, signed: p.signed, signers: p.signers });
    steps = [
      { key: "collect", label: t("hr.collect"), href: "/hr/reviews", done: after(["calibrating", "locked", "published"]) || (status === "reviewing" && p.missing === 0),
        meta: after(["draft", "active"]) ? t("meta.notStarted") : p.missing > 0 ? t("meta.missing", { n: p.missing }) : t("meta.allIn") },
      { key: "fairness", label: t("hr.fairness"), href: "/hr/fairness", done: after(["locked", "published"]) || (pending === 0 && p.missing === 0),
        meta: after(["draft", "active"]) ? t("meta.notStarted") : pending > 0 ? t("meta.decide", { n: pending }) : t("meta.nothingToDecide") },
      { key: "calibrate", label: t("hr.calibrate"), href: "/hr/calibration", done: status === "published",
        meta: status === "calibrating" ? t("meta.signed", { signed: p.signed, total: p.signers })
          : status === "locked" ? t("meta.locked")
          : status === "published" ? t("meta.published")
          : status === "reviewing" && p.missing === 0 ? t(pending > 0 ? "meta.afterDecisions" : "meta.ready")
          : t("meta.notYet") },
    ];
  } else {
    next = nextForManager({ status, myLeft: p.myLeft, iSigned: p.iSigned, goalsToAgree: p.goalsToAgree });
    steps = [
      // Before reviews open, step 1 is about agreeing goals.
      { key: "write", label: t(after(["draft", "active"]) ? "mgr.goals" : "mgr.write"), href: "/team", done: !after(["draft", "active"]) && p.myLeft === 0,
        meta: after(["draft", "active"]) ? (p.goalsToAgree > 0 ? t("meta.goalsToAgree", { n: p.goalsToAgree }) : t("meta.reviewsLater")) : p.myLeft > 0 ? t("meta.left", { n: p.myLeft }) : t("meta.allSubmitted") },
      { key: "calibrate", label: t("mgr.calibrate"), href: "/team/calibration", done: p.iSigned || after(["locked", "published"]),
        meta: status === "calibrating" ? t(p.iSigned ? "meta.signedOff" : "meta.signNeeded")
          : after(["locked", "published"]) ? t("meta.done")
          : t("meta.opensLater") },
      { key: "results", label: t("mgr.results"), done: status === "published",
        meta: status === "published" ? t("meta.published") : t("meta.afterPublish") },
    ];
  }

  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="t-h1">{t(props.variant === "manager" ? "titleTeam" : "title")}</h1>
        <p className="t-small text-ink-3">{p.cycle.name}</p>
      </div>
      <nav aria-label={t("label")}>
        <ol className={cx("grid gap-2", steps.length === 3 && "sm:grid-cols-3")}>
          {steps.map((s, i) => {
            const here = s.key === props.active;
            const isNext = next.step === i + 1;
            const body = (
              <>
                <span
                  aria-hidden
                  className={cx(
                    "num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-black",
                    s.done ? "bg-ink text-white" : here ? "bg-brand text-ink shadow-[0_2px_0_var(--color-brand-lip)]" : "bg-line text-ink-3",
                  )}
                >
                  {s.done ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={cx("block text-[14px] font-extrabold", here ? "text-brand-ink" : "text-ink")}>{s.label}</span>
                  <span className="t-small block text-ink-3">{s.meta}</span>
                  {isNext && <span className="t-small mt-1 inline-block rounded-full bg-ink px-2 py-0.5 font-extrabold text-white">{t("next.youAreHere")}</span>}
                </span>
              </>
            );
            const box = cx(
              "flex h-full items-start gap-3 rounded-lg p-3.5 transition-colors",
              here ? "bg-brand-soft" : "bg-surface shadow-[inset_0_0_0_2px_var(--color-line)]",
            );
            return (
              <li key={s.key}>
                {s.href ? (
                  <Link href={s.href} aria-current={here ? "page" : undefined} className={cx(box, !here && "hover:bg-sunken")}>
                    {body}
                  </Link>
                ) : (
                  <div className={box}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {/* The one next thing to do, when it happens on another page. On the page where it
          happens, the step above is already marked "Next step", so the bar would repeat it. */}
      {!(next.href !== null && next.href === steps.find((s) => s.key === props.active)?.href) && <NextBar next={next} who={props.variant} />}
    </header>
  );
}
