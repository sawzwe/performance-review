import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate } from "@/shared/format";
import { EmptyState, Notice, Textarea } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { loadCalibration } from "@/features/cycles/calibration.service";
import { signOffAction, withdrawSignOffAction } from "@/features/cycles/actions";
import { AlignmentTable, CalibrationSteps, RatingsTable } from "@/features/cycles/components/CalibrationParts";

export default async function ManagerCalibrationPage() {
  const user = await requireRole("manager");
  const [t, locale] = await Promise.all([getTranslations("calib"), getLocale()]);
  const c = await loadCalibration(await createClient(), user.employeeId);
  if (!c) return <EmptyState title={t("noCycle")} />;
  const open = ["calibrating", "locked", "published"].includes(c.cycle.status);

  return (
    <div className="fade-in space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-h1">{t("managerTitle")}</h1>
        <p className="t-small text-ink-3">{c.cycle.name}</p>
      </header>
      <CalibrationSteps status={c.cycle.status} />

      {!open ? (
        <EmptyState title={t("manager.notOpenTitle")}>{t("manager.notOpen")}</EmptyState>
      ) : (
        <>
          <section className="rounded-xl bg-surface p-5 shadow-card">
            {c.cycle.status === "calibrating" && c.isReviewer && !c.mySignOff && (
              <div className="space-y-3">
                <h2 className="t-h2">{t("manager.signTitle")}</h2>
                <p className="t-body max-w-[72ch] text-ink-2">{t("manager.signBody")}</p>
                <ActionForm action={signOffAction} className="space-y-3">
                  <input type="hidden" name="cycleId" value={c.cycle.id} />
                  <label className="block max-w-xl space-y-1.5">
                    <span className="t-small block">{t("manager.note")}</span>
                    <Textarea name="note" rows={2} className="min-h-[72px]" placeholder={t("manager.noteHint")} />
                  </label>
                  <SubmitButton>{t("manager.sign")}</SubmitButton>
                </ActionForm>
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
            <p className="t-small mt-3 text-ink-3">{t("manager.progress", { signed: c.signedCount, total: c.managers.length })}</p>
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
