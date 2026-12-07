import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { env } from "@/shared/config/env";
import { ActionDialog, Button, buttonClass, EmptyState, Notice } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { loadCalibration } from "@/features/cycles/calibration.service";
import { computeCycleFairness } from "@/features/fairness/service";
import { resetDemoAction, demoFillAction, demoSignOffAllAction, lockCalibrationAction, publishResultsAction, reopenReviewsAction, startCalibrationAction, unlockCalibrationAction } from "@/features/cycles/actions";
import { AlignmentTable, RatingsTable, SignOffList } from "@/features/cycles/components/CalibrationParts";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

export default async function HrCalibrationPage() {
  const user = await requireRole("hr");
  const [t, tc] = await Promise.all([getTranslations("calib"), getTranslations("confirm")]);
  const db = await createClient();
  const c = await loadCalibration(db, user.employeeId);
  if (!c) return <NoCycleYet hr />;
  const status = c.cycle.status;
  const f = ["reviewing", "calibrating"].includes(status) ? await computeCycleFairness(db, c.cycle) : null;
  const missing = f ? f.engine.blockers.missingReviews + f.engine.blockers.needsReviewer : 0;
  const pending = f?.engine.pendingDecisions ?? 0;
  const allSigned = c.managers.length > 0 && c.signedCount === c.managers.length;
  const hidden = <input type="hidden" name="cycleId" value={c.cycle.id} />;

  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="hr" active="calibrate" viewerId={user.employeeId} />

      {/* The one next step, and what blocks it */}
      <section className="rounded-xl bg-surface p-5 shadow-card">
        {status === "reviewing" && (
          <div className="space-y-4">
            <div>
              <h2 className="t-h2">{t("next.start.title")}</h2>
              <p className="t-body mt-1 max-w-[72ch] text-ink-2">{t("next.start.body")}</p>
            </div>
            {missing > 0 ? (
              <Notice
                tone="warning"
                title={t("next.start.blocked", { n: missing })}
                action={<Link href="/hr/reviews" className={buttonClass({ variant: "secondary", size: "sm" })}>{t("openReviews")}</Link>}
              >
                {t("next.start.blockedBody")}
              </Notice>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {/* A big step, so it asks first and says what changes. Greyed out until it can be used. */}
              {missing > 0 ? (
                <Button disabled>{t("next.start.button")}</Button>
              ) : (
                <ActionDialog trigger={t("next.start.button")} triggerVariant="primary" triggerSize="md" demo="start-calibration" title={tc("startCalibration.title")} description={tc("startCalibration.body")} action={startCalibrationAction} submitLabel={t("next.start.button")} cancelLabel={t("cancel")}>
                  {hidden}
                </ActionDialog>
              )}
              {env.demoMode && missing > 0 && (
                <ActionForm action={demoFillAction}>{hidden}<SubmitButton variant="soft" size="sm" demo="demo-reviews">{t("demo.fillShort")}</SubmitButton></ActionForm>
              )}
            </div>
          </div>
        )}

        {status === "calibrating" && (
          <div className="space-y-4">
            <div>
              <h2 className="t-h2">{t("next.lock.title", { signed: c.signedCount, total: c.managers.length })}</h2>
              <p className="t-body mt-1 max-w-[72ch] text-ink-2">{t("next.lock.body")}</p>
            </div>
            {pending > 0 && (
              <Notice tone="warning" title={t("next.lock.pending", { n: pending })} action={<Link href="/hr/fairness" className={buttonClass({ variant: "secondary", size: "sm" })}>{t("openFairness")}</Link>}>
                {t("next.lock.pendingBody")}
              </Notice>
            )}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
              <SignOffList managers={c.managers} />
              {/* One action. It unlocks itself once every manager has signed off. */}
              <div className="flex flex-col gap-2 lg:w-64">
                {!allSigned || pending > 0 ? (
                  <Button block disabled>{t("next.lock.button")}</Button>
                ) : (
                  <ActionDialog trigger={t("next.lock.button")} triggerVariant="primary" triggerSize="md" triggerBlock demo="lock" title={tc("lock.title")} description={tc("lock.body")} action={lockCalibrationAction} submitLabel={t("next.lock.button")} cancelLabel={t("cancel")}>
                    {hidden}
                  </ActionDialog>
                )}
                {!allSigned && <p className="t-small text-ink-3">{t("next.lock.waiting", { n: c.managers.length - c.signedCount })}</p>}
                {/* Demo: one person plays every manager, so sign off for all of them here. */}
                {env.demoMode && !allSigned && (
                  <ActionForm action={demoSignOffAllAction}>{hidden}<SubmitButton variant="soft" size="sm" block demo="demo-signoff">{t("demo.signAllShort")}</SubmitButton></ActionForm>
                )}
                {/* Rare way back, kept quiet: a manager found a mistake in a review. */}
                <ActionDialog trigger={t("next.lock.reopen")} triggerVariant="ghost" title={t("next.lock.reopenTitle")} description={t("next.lock.reopenBody")} action={reopenReviewsAction} submitLabel={t("next.lock.reopen")} cancelLabel={t("cancel")}>
                  {hidden}
                </ActionDialog>
              </div>
            </div>
          </div>
        )}

        {status === "locked" && (
          <div className="space-y-4">
            <div>
              <h2 className="t-h2">{t("next.publish.title")}</h2>
              <p className="t-body mt-1 max-w-[72ch] text-ink-2">{t("next.publish.body", { n: c.rows.length })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionDialog trigger={t("next.publish.button")} triggerVariant="primary" triggerSize="md" demo="publish" title={t("next.publish.confirmTitle", { n: c.rows.length })} description={t("next.publish.confirmBody")} action={publishResultsAction} submitLabel={t("next.publish.confirm")} cancelLabel={t("cancel")}>
                {hidden}
              </ActionDialog>
              <ActionDialog trigger={t("next.publish.unlock")} triggerVariant="ghost" triggerSize="md" title={t("next.publish.unlockTitle")} description={t("next.publish.unlockBody")} action={unlockCalibrationAction} submitLabel={t("next.publish.unlock")} cancelLabel={t("cancel")}>
                {hidden}
              </ActionDialog>
            </div>
          </div>
        )}

        {status === "published" && (
          <div>
            <h2 className="t-h2">{t("next.done.title")}</h2>
            <p className="t-body mt-1 text-ink-2">{t("next.done.body")}</p>
          </div>
        )}

        {!["reviewing", "calibrating", "locked", "published"].includes(status) && <p className="t-body text-ink-2">{t("next.notYet")}</p>}
      </section>

      {c.rows.length > 0 ? (
        <>
          <section className="space-y-3">
            <div>
              <h2 className="t-h2">{t("alignTitle")}</h2>
              <p className="t-small mt-0.5 max-w-[72ch] text-ink-3">{t("alignHint")}</p>
            </div>
            <AlignmentTable depts={c.depts} />
          </section>
          <section className="space-y-3">
            <h2 className="t-h2">{t("ratingsTitle", { n: c.rows.length })}</h2>
            <RatingsTable rows={c.rows} />
          </section>
        </>
      ) : (
        status === "reviewing" && <EmptyState title={t("noSnapshotTitle")}>{t("noSnapshot")}</EmptyState>
      )}

      {env.demoMode && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <p className="t-small max-w-[60ch] text-ink-2">{t("demo.hint")}</p>
          <div className="flex flex-wrap items-center gap-2">
          {/* Shortcuts that act for other people, so one person can run the whole demo. */}
          {/* Closes itself when the reset is done; the page refreshes with the starting story. */}
          <ActionDialog trigger={t("demo.reset")} triggerVariant="secondary" title={t("demo.resetTitle")} action={resetDemoAction} submitLabel={t("demo.resetConfirm")} submitVariant="danger" cancelLabel={t("cancel")}>
            <p className="t-body">{t("demo.resetBody")}</p>
          </ActionDialog>
          </div>
        </section>
      )}
    </div>
  );
}
