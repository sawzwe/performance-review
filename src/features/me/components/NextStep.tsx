import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { buttonClass, cx } from "@/shared/ui";
import { JOURNEY, type JourneyStep, type NextAction } from "@/features/goals/journey";
import { AddGoalDialog, EditGoalDialog } from "@/features/goals/components/GoalDialogs";
import { LogOneToOne } from "@/features/check-ins/components/LogOneToOne";
import { HowItWorks } from "./HowItWorks";

type Ctx = {
  cycleId: string;
  employeeId: string;
  manager: string;
  deadline: string | null;
  today: string;
  defaultDue: string;
  fixGoal?: { id: string; title: string; metric: string | null; weight: number; due: string | null };
};

/**
 * The top of the employee page: the five steps of the year, and the one thing to do now
 * with one big button. Written for someone who has never used the tool.
 */
export async function NextStep({ step, next, ctx }: { step: JourneyStep; next: NextAction; ctx: Ctx }) {
  const [t, locale] = await Promise.all([getTranslations("me"), getLocale()]);
  const at = JOURNEY.indexOf(step);
  const big = { size: "lg" as const, block: true };

  let title = "";
  let body = "";
  let action: React.ReactNode = null;
  switch (next.kind) {
    case "addGoal":
      title = t("next.addGoal.title");
      body = t("next.addGoal.body", { manager: ctx.manager });
      action = <AddGoalDialog cycleId={ctx.cycleId} employeeId={ctx.employeeId} defaultDue={ctx.defaultDue} {...big} />;
      break;
    case "fixGoal":
      title = t("next.fixGoal.title", { manager: ctx.manager });
      body = next.note ? `“${next.note}”` : t("next.fixGoal.body");
      action = ctx.fixGoal ? <EditGoalDialog goal={ctx.fixGoal} variant="primary" {...big} /> : null;
      break;
    case "goalsWaiting":
      title = t("next.goalsWaiting.title", { manager: ctx.manager });
      body = t("next.goalsWaiting.body", { n: next.count });
      break;
    case "fillWeights":
      title = t("next.fillWeights.title", { w: next.agreedWeight });
      body = t("next.fillWeights.body");
      action = <AddGoalDialog cycleId={ctx.cycleId} employeeId={ctx.employeeId} defaultDue={ctx.defaultDue} {...big} />;
      break;
    case "logOneToOne":
      title = next.daysSince === null ? t("next.meet.titleNone", { manager: ctx.manager }) : t("next.meet.title", { days: next.daysSince, manager: ctx.manager });
      body = t("next.meet.body");
      action = <LogOneToOne cycleId={ctx.cycleId} employeeId={ctx.employeeId} withName={ctx.manager} today={ctx.today} variant="primary" {...big} />;
      break;
    case "selfReview":
      title = t("next.selfReview.title");
      body = ctx.deadline ? t("next.selfReview.body", { date: fmtDate(ctx.deadline, locale) }) : t("next.selfReview.bodyNoDate");
      action = <Link href="/me/review" className={buttonClass({ variant: "primary", ...big })}>{t(next.started ? "next.selfReview.continue" : "next.selfReview.start")}</Link>;
      break;
    case "waitManager":
      title = t("next.waitManager.title", { manager: ctx.manager });
      body = t("next.waitManager.body");
      action = <Link href="/me/review" className={buttonClass({ variant: "secondary", ...big })}>{t("next.waitManager.view")}</Link>;
      break;
    case "waitCalibration":
      title = t("next.waitCalibration.title");
      body = t("next.waitCalibration.body");
      break;
    case "seeResult":
      title = t("next.seeResult.title");
      body = t("next.seeResult.body");
      action = <a href="#result" className={buttonClass({ variant: "primary", ...big })}>{t("next.seeResult.open")}</a>;
      break;
    case "notInCycle":
      title = t("next.notInCycle.title");
      body = t("next.notInCycle.body");
      break;
  }

  return (
    <section aria-labelledby="next-step" className="overflow-hidden rounded-xl bg-surface shadow-card">
      {/* The year in five steps. They really are a sequence, so they're numbered. */}
      <div className="bg-sunken px-3 pt-2.5 pb-3">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <p className="t-small font-bold text-ink-2">{t("stepsLabel")}</p>
        <HowItWorks manager={ctx.manager} />
      </div>
      <ol className="grid grid-cols-5 gap-1" aria-label={t("stepsLabel")}>
        {JOURNEY.map((s, i) => {
          const done = i < at;
          const now = i === at;
          return (
            <li key={s} aria-current={now ? "step" : undefined} className="flex flex-col items-center gap-1.5 text-center">
              <span className="relative flex w-full items-center justify-center">
                {i > 0 && <span aria-hidden className={cx("absolute top-1/2 right-1/2 h-0.5 w-full -translate-y-1/2", i <= at ? "bg-ink" : "bg-line-strong")} />}
                <span
                  className={cx(
                    "num relative flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-black",
                    done ? "bg-ink text-white" : now ? "bg-brand text-ink shadow-[0_2px_0_var(--color-brand-lip)]" : "bg-surface text-ink-3 shadow-[inset_0_0_0_2px_var(--color-line-strong)]",
                  )}
                >
                  {done ? "✓" : i + 1}
                </span>
              </span>
              <span className={cx("text-[11px] leading-tight font-extrabold sm:text-[13px]", now ? "text-brand-ink" : done ? "text-ink" : "text-ink-3")}>{t(`step.${s}`)}</span>
            </li>
          );
        })}
      </ol>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <p className="t-small font-bold text-brand-ink">{t("nextLabel")}</p>
          <h2 id="next-step" className="t-h2 mt-0.5">{title}</h2>
          <p className="t-body mt-1 text-ink-2">{body}</p>
        </div>
        {action && <div className="sm:max-w-xs">{action}</div>}
      </div>
    </section>
  );
}
