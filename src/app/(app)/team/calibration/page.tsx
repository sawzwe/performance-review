import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate } from "@/shared/format";
import { ActionDialog, EmptyState, Notice, Textarea } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { loadCalibration } from "@/features/cycles/calibration.service";
import { signOffAction, withdrawSignOffAction } from "@/features/cycles/actions";
import { AlignmentTable, RatingsTable } from "@/features/cycles/components/CalibrationParts";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

export default async function ManagerCalibrationPage() {
  const user = await requireRole("manager");
  const [t, tc, locale] = await Promise.all([getTranslations("calib"), getTranslations("confirm"), getLocale()]);
  const c = await loadCalibration(await createClient(), user.employeeId);
  if (!c) return <NoCycleYet hr={false} />;
  const open = ["calibrating", "locked", "published"].includes(c.cycle.status);

  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="manager" active="calibrate" viewerId={user.employeeId} />

      {!open ? (
        <EmptyState title={t("manager.notOpenTitle")}>{t("manager.notOpen")}</EmptyState>
      ) : (
        <>
          <section className="rounded-xl bg-surface p-5 shadow-card">
            {c.cycle.status === "calibrating" && c.isReviewer && !c.mySignOff && (
              <div className="space-y-3">
                <h2 className="t-h2">{t("manager.signTitle")}</h2>
                <p className="t-body max-w-[72ch] text-ink-2">{t("manager.signBody")}</p>
                {/* Signing off is the manager's agreement to the ratings: it asks first. */}
                <ActionDialog trigger={t("manager.sign")} triggerVariant="primary" triggerSize="md" demo="sign-off" title={tc("signOff.title")} description={tc("signOff.body")} action={signOffAction} submitLabel={t("manager.sign")} cancelLabel={tc("cancel")}>
                  <input type="hidden" name="cycleId" value={c.cycle.id} />
                  <label className="block space-y-1.5">
                    <span className="t-small block">{t("manager.note")}</span>
                    <Textarea name="note" rows={2} className="min-h-[72px]" placeholder={t("manager.noteHint")} />
                  </label>
                </ActionDialog>
              </div>
            )}
            {c.mySignOff && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Notice tone="success" title={t("manager.signedTitle", { date: fmtDate(c.mySignOff.signed_at, locale) })}>{c.mySignOff.note ?? t("manager.signedBody")}</Notice>
                {c.cycle.status === "calibrating" && (
                  <ActionForm action={withdrawSignOffAction} className="space-y-3">
                    <input type="hidden" name="cycleId" value={c.cycle.id} />
                    <SubmitButton variant="ghost">{t("manager.withdraw")}</SubmitButton>
                  </ActionForm>
                )}
              </div>
            )}
            {c.cycle.status !== "calibrating" && !c.mySignOff && <p className="t-body text-ink-2">{t(`manager.state.${c.cycle.status}`)}</p>}
            <p className="t-small mt-3 text-ink-3">{t("manager.progress", { signed: c.allSignOffs })}</p>
          </section>

          {c.rows.length > 0 && (
            <>
              <section className="space-y-3">
                <div>
                  <h2 className="t-h2">{t("alignTitle")}</h2>
                  <p className="t-small mt-0.5 max-w-[72ch] text-ink-3">{t("manager.privacy")}</p>
                </div>
                <AlignmentTable depts={c.depts} />
              </section>
              <section className="space-y-3">
                <h2 className="t-h2">{t("ratingsTitle", { n: c.rows.length })}</h2>
                <RatingsTable rows={c.rows} />
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
