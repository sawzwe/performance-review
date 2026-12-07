import { getTranslations } from "next-intl/server";
import { ActionDialog } from "@/shared/ui";
import { advanceCycleAction } from "../actions";

/**
 * Before reviews: the one button that moves the cycle on. Draft -> goal setting (people set
 * goals and log one-to-ones), then goal setting -> reviews (self, peer and manager reviews
 * open; peers are picked automatically).
 */
export async function StagePanel({ cycleId, status, people, goals, noReviewer = 0 }: { cycleId: string; status: string; people: number; goals: { agreed: number; proposed: number }; /** People with no reviewer: reviews can't start until they have one. */ noReviewer?: number }) {
  if (status !== "draft" && status !== "active") return null;
  const [t, tc] = await Promise.all([getTranslations("stage"), getTranslations("confirm")]);
  const k = status === "draft" ? "draft" : "active";
  return (
    <section className="rounded-xl bg-surface p-5 shadow-card">
      <h2 className="t-h3">{t(`${k}.title`)}</h2>
      <p className="t-body mt-1 max-w-[70ch] text-ink-2">{t(`${k}.body`, { people, agreed: goals.agreed, proposed: goals.proposed })}</p>
      {noReviewer > 0 && <p className="t-small mt-3 rounded-lg bg-warning-soft px-4 py-3 text-warning">{t("noReviewer", { n: noReviewer })}</p>}
      <div className="mt-4 flex flex-wrap items-start gap-2">
        {/* Moving the cycle on can't be undone, so it asks first and says what changes. */}
        <ActionDialog
          trigger={t(`${k}.button`)}
          triggerVariant="primary"
          triggerSize="md"
          demo={status === "draft" ? "open-goals" : "start-reviews"}
          title={tc(`${k === "draft" ? "openGoals" : "startReviews"}.title`, { n: people })}
          description={tc(`${k === "draft" ? "openGoals" : "startReviews"}.body`)}
          action={advanceCycleAction}
          submitLabel={t(`${k}.button`)}
          cancelLabel={tc("cancel")}
        >
          <input type="hidden" name="cycleId" value={cycleId} />
          <input type="hidden" name="to" value={status === "draft" ? "active" : "reviewing"} />
        </ActionDialog>
      </div>
    </section>
  );
}
