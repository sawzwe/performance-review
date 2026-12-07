import { getTranslations } from "next-intl/server";
import { Avatar, Badge, buttonClass, cx } from "@/shared/ui";
import { PendingLink } from "@/shared/ui/PendingLink";

/** "Review your manager": one card while reviews are open. Anonymous, never in a score. */
export async function UpwardCard({ manager, status }: { manager: { name: string; title: string }; status: "none" | "draft" | "submitted" }) {
  const t = await getTranslations("upward");
  return (
    <section aria-labelledby="upward" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="upward" className="t-h3">{t("cardTitle")}</h2>
      <p className="t-small mt-1 text-ink-3">{t("cardHint")}</p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={manager.name} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold">{manager.name}</p>
          <p className="t-small truncate text-ink-3">{manager.title}</p>
        </div>
        {status === "submitted" ? (
          <Badge tone="success" dot>{t("sent")}</Badge>
        ) : (
          <PendingLink href="/me/upward" data-demo="upward" className={cx(buttonClass({ variant: status === "draft" ? "secondary" : "soft", size: "sm" }), "shrink-0")}>
            {t(status === "draft" ? "continue" : "start")}
          </PendingLink>
        )}
      </div>
    </section>
  );
}
