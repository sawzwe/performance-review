import { getTranslations } from "next-intl/server";
import { Avatar } from "@/shared/ui";

/** Who you work with: your team and who you report to. Matters most to newcomers. */
export async function MyTeam({
  department,
  manager,
  teammates,
}: {
  department: string | null;
  manager: { name: string; title: string; active: boolean } | null;
  teammates: { id: string; name: string }[];
}) {
  const t = await getTranslations("me.team");
  const shown = teammates.slice(0, 5);
  return (
    <section aria-labelledby="my-team" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="my-team" className="t-h3">{t("title")}</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-3">
          {manager ? (
            <>
              <Avatar name={manager.name} size={44} />
              <div className="min-w-0">
                <p className="t-small text-ink-3">{t("reportsTo")}</p>
                <p className="truncate font-extrabold">{manager.name}</p>
                <p className="t-small truncate text-ink-3">{manager.active ? manager.title : t("managerLeft")}</p>
              </div>
            </>
          ) : (
            <p className="t-body text-ink-3">{t("noManager")}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {shown.length > 0 && (
            <span className="flex -space-x-2" aria-hidden>
              {shown.map((p) => (
                <span key={p.id} className="rounded-full ring-2 ring-surface">
                  <Avatar name={p.name} size={32} />
                </span>
              ))}
            </span>
          )}
          <div className="min-w-0">
            <p className="t-small text-ink-3">{department ?? t("noDepartment")}</p>
            <p className="font-extrabold">{teammates.length ? t("teammates", { n: teammates.length }) : t("noTeammates")}</p>
            {teammates.length > 0 && <p className="t-small truncate text-ink-3">{teammates.map((p) => p.name.split(" ")[0]).join(", ")}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
