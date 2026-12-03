import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cx } from "@/shared/ui";
import { BOXES, BOX_TONE, type BoxKey } from "../ninebox";
import type { Placed } from "../service";

const toneClass = {
  great: "bg-success-soft",
  good: "bg-[#eef8f1]",
  neutral: "bg-sunken",
  watch: "bg-warning-soft",
  act: "bg-danger-soft",
} as const;

/**
 * The 9-box grid. Each box shows how many people sit there and their initials;
 * clicking a box lists them with the reasons on the right.
 */
export async function NineBox({ placed, selected, hrefFor }: { placed: Placed[]; selected: BoxKey; hrefFor: (box: BoxKey) => string }) {
  const t = await getTranslations("dash.box");
  const rows = [...BOXES].reverse(); // high growth on top
  return (
    <figure className="m-0">
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <div className="flex items-center">
          <span className="t-small text-ink-3 [writing-mode:vertical-rl] rotate-180">{t("growthAxis")} →</span>
        </div>
        <div className="grid grid-cols-3 gap-2" role="list" aria-label={t("label")}>
          {rows.flatMap((row) =>
            row.map((key) => {
              const people = placed.filter((p) => p.box === key);
              const on = key === selected;
              return (
                <Link
                  key={key}
                  role="listitem"
                  href={hrefFor(key)}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={cx(
                    "group relative flex min-h-[112px] flex-col rounded-[16px] p-3 transition-[box-shadow,transform] duration-150",
                    toneClass[BOX_TONE[key]],
                    on ? "shadow-[inset_0_0_0_3px_var(--color-ink)]" : "hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-8px_rgb(28_29_36/0.35)]",
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-[14px] leading-tight font-black">{t(`${key}.name`)}</span>
                    <span className="num text-[22px] leading-none font-black">{people.length}</span>
                  </span>
                  <span className="t-small mt-0.5 text-ink-2">{t(`${key}.action`)}</span>
                  <span className="mt-auto flex flex-wrap gap-1 pt-2" aria-hidden>
                    {people.slice(0, 7).map((p) => (
                      <span key={p.id} title={p.name} className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-black text-ink shadow-[0_1px_0_rgb(28_29_36/0.12)]">
                        {p.name.split(" ").map((s) => s[0]).join("").slice(0, 2)}
                      </span>
                    ))}
                    {people.length > 7 && <span className="t-small self-center text-ink-3">+{people.length - 7}</span>}
                  </span>
                </Link>
              );
            }),
          )}
        </div>
        <span />
        <span className="t-small text-center text-ink-3">{t("performanceAxis")} →</span>
      </div>
    </figure>
  );
}
