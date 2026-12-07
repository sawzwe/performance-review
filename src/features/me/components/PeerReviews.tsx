import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, buttonClass, cx } from "@/shared/ui";
import { PendingLink } from "@/shared/ui/PendingLink";

type Item = { id: string; name: string; title: string; status: "none" | "draft" | "submitted" };

/**
 * Peer reviews I've been asked to write: teammates picked automatically, competencies
 * only, anonymous to them. Shown while reviews are open; hidden when there are none.
 */
export async function PeerReviews({ items, open, deadline }: { items: Item[]; open: boolean; deadline: string }) {
  if (!items.length) return null;
  const [t, locale] = await Promise.all([getTranslations("me.peers"), getLocale()]);
  const left = items.filter((i) => i.status !== "submitted").length;
  return (
    <section aria-labelledby="peers" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="peers" className="t-h3">{t("title")}</h2>
        <p className="t-small font-bold text-ink-2">{left ? t("left", { n: left, total: items.length }) : t("allDone")}</p>
      </div>
      <p className="t-small mt-1 text-ink-3">{t("why", { date: fmtDate(deadline, locale) })}</p>
      <ul className="mt-3 divide-y-2 divide-line">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={p.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-extrabold">{p.name}</p>
              <p className="t-small truncate text-ink-3">{p.title}</p>
            </div>
            {p.status === "submitted" ? (
              <Badge tone="success" dot>{t("sent")}</Badge>
            ) : open ? (
              <PendingLink href={`/me/peer/${p.id}`} data-demo="peer-review" className={cx(buttonClass({ variant: p.status === "draft" ? "secondary" : "soft", size: "sm" }), "shrink-0")}>
                {t(p.status === "draft" ? "continue" : "start")}
              </PendingLink>
            ) : (
              <Badge>{t("closed")}</Badge>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
