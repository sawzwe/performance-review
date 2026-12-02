import { getTranslations } from "next-intl/server";
import { CYCLE_STATUSES, type CycleStatus } from "@/types/database";
import { cx } from "@/shared/ui";

export async function CycleStepper({ status }: { status: CycleStatus }) {
  const t = await getTranslations("status.cycle");
  const idx = CYCLE_STATUSES.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-xs font-medium" aria-label="Cycle stage">
      {CYCLE_STATUSES.map((s, i) => (
        <li key={s} className="flex items-center gap-1">
          <span aria-current={s === status ? "step" : undefined} className={cx("rounded-full px-2.5 py-1", i < idx && "bg-good-soft text-good", s === status && "bg-ink text-white", i > idx && "bg-panel text-mute")}>
            {i < idx ? "✓ " : ""}{t(s)}
          </span>
          {i < CYCLE_STATUSES.length - 1 && <span aria-hidden className="text-line">—</span>}
        </li>
      ))}
    </ol>
  );
}
