import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { advanceCycleAction, demoFillGoalsAction } from "../actions";
import { env } from "@/shared/config/env";

/**
 * Before reviews: the one button that moves the cycle on. Draft -> goal setting (people set
 * goals and log one-to-ones), then goal setting -> reviews (self, peer and manager reviews
 * open; peers are picked automatically).
 */
export async function StagePanel({ cycleId, status, people, goals, noReviewer = 0 }: { cycleId: string; status: string; people: number; goals: { agreed: number; proposed: number }; /** People with no reviewer: reviews can't start until they have one. */ noReviewer?: number }) {
  if (status !== "draft" && status !== "active") return null;
  const t = await getTranslations("stage");
  const k = status === "draft" ? "draft" : "active";
  return (
    <section className="rounded-xl bg-surface p-5 shadow-card">
      <h2 className="t-h3">{t(`${k}.title`)}</h2>
      <p className="t-body mt-1 max-w-[70ch] text-ink-2">{t(`${k}.body`, { people, agreed: goals.agreed, proposed: goals.proposed })}</p>
      {noReviewer > 0 && <p className="t-small mt-3 rounded-lg bg-warning-soft px-4 py-3 text-warning">{t("noReviewer", { n: noReviewer })}</p>}
      <div className="mt-4 flex flex-wrap items-start gap-2">
        <ActionForm action={advanceCycleAction} className="space-y-3">
          <input type="hidden" name="cycleId" value={cycleId} />
          <input type="hidden" name="to" value={status === "draft" ? "active" : "reviewing"} />
          <SubmitButton>{t(`${k}.button`)}</SubmitButton>
        </ActionForm>
        {/* Demo: one person can't play every employee, so fill in everyone else's year. */}
        {env.demoMode && status === "active" && (
          <ActionForm action={demoFillGoalsAction} className="space-y-3">
            <input type="hidden" name="cycleId" value={cycleId} />
            <SubmitButton variant="soft">{t("demoGoals")}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </section>
  );
}
