import { getLocale, getTranslations } from "next-intl/server";
import { Avatar, Badge, cx } from "@/shared/ui";
import { MyResult } from "@/features/results/components/MyResult";
import type { ResultDetails } from "@/features/people/service";

type Past = { cycleId: string; cycle: string; period: { start: string; end: string }; rating: number | null; publishedAt: string; details: ResultDetails };

/**
 * Your profile: who you are here, who you report to, your team, and (optionally)
 * your past results. Each past result says what period it covered; tap to read it.
 */
export async function MyProfile({
  me,
  manager,
  teammates,
  past,
  pastOnly,
  idSuffix = "",
}: {
  me: { name: string; title: string; department: string | null } | null;
  manager: { name: string; title: string; active: boolean } | null;
  teammates: { id: string; name: string }[];
  past?: Past[];
  /** Phone: past results on their own, at the bottom of the page. */
  pastOnly?: boolean;
  /** Rendered in both layouts (phone and PC): keep ids unique. */
  idSuffix?: string;
}) {
  const [t, tr, locale] = await Promise.all([getTranslations("me.team"), getTranslations("rating"), getLocale()]);
  const loc = locale === "th" ? "th-TH" : "en-GB";
  const month = (d: string) => new Intl.DateTimeFormat(loc, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const shown = teammates.slice(0, 5);

  return (
    <section aria-labelledby={`my-profile${idSuffix}`} className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id={`my-profile${idSuffix}`} className="sr-only">{t("profileTitle")}</h2>
      {!pastOnly && me && (
        <div className="flex items-center gap-3">
          <Avatar name={me.name} size={52} />
          <div className="min-w-0">
            <p className="t-h3 truncate">{me.name}</p>
            <p className="t-small truncate text-ink-3">{me.title}{me.department ? `, ${me.department}` : ""}</p>
          </div>
        </div>
      )}

      {!pastOnly && (
      <dl className="mt-4 space-y-4 border-t-2 border-line pt-4">
        <div>
          <dt className="t-small text-ink-3">{t("reportsTo")}</dt>
          <dd className="mt-1.5 flex items-center gap-3">
            {manager ? (
              <>
                <Avatar name={manager.name} size={36} />
                <span className="min-w-0">
                  <span className="block truncate font-extrabold">{manager.name}</span>
                  <span className="t-small block truncate text-ink-3">{manager.active ? manager.title : t("managerLeft")}</span>
                </span>
              </>
            ) : (
              <span className="t-body text-ink-3">{t("noManager")}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="t-small text-ink-3">{t("title")}</dt>
          <dd className="mt-1.5 flex items-center gap-3">
            {shown.length > 0 && (
              <span className="flex -space-x-2" aria-hidden>
                {shown.map((p) => (
                  <span key={p.id} className="rounded-full ring-2 ring-surface">
                    <Avatar name={p.name} size={30} />
                  </span>
                ))}
              </span>
            )}
            <span className="min-w-0">
              <span className="block font-extrabold">{teammates.length ? t("teammates", { n: teammates.length }) : t("noTeammates")}</span>
              {teammates.length > 0 && <span className="t-small block truncate text-ink-3">{teammates.map((p) => p.name.split(" ")[0]).join(", ")}</span>}
            </span>
          </dd>
        </div>
      </dl>
      )}

      {past && past.length > 0 && (
        <div className={cx(!pastOnly && "mt-4 border-t-2 border-line pt-4")}>
          <h3 className={pastOnly ? "t-h3 mb-3" : "t-small mb-2 text-ink-3"}>{t("pastTitle")}</h3>
          <ul className="space-y-2">
            {past.map((r) => (
              <li key={r.cycleId}>
                <details className="group rounded-lg shadow-[inset_0_0_0_2px_var(--color-line)] open:shadow-[inset_0_0_0_2px_var(--color-line-strong)]">
                  <summary className="flex cursor-pointer list-none items-start gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">{r.cycle}</span>
                      <span className="t-small block text-ink-3">{t("covered", { from: month(r.period.start), to: month(r.period.end) })}</span>
                      {r.rating && <Badge tone={r.rating >= 4 ? "success" : r.rating === 3 ? "info" : "warning"} className="mt-2">{tr(String(r.rating))}</Badge>}
                    </span>
                    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180">
                      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </summary>
                  <div className="px-3.5 pb-3.5">
                    <MyResult r={r} plain />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
