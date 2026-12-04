import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { Avatar, Badge, buttonClass } from "@/shared/ui";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";
import { NavLink } from "@/shared/ui/NavLink";
import { env } from "@/shared/config/env";
import { PERSONAS } from "@/features/auth/demo";
import { ViewAsMenu } from "@/features/auth/components/ViewAsMenu";

/**
 * App shell: a floating sidebar of HR modules (only Performance is built in this
 * prototype) and a top bar with who is signed in.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const t = await getTranslations();
  const modules = [
    { key: "performance", active: true, colour: "var(--color-clay-orange)" },
    { key: "employees", active: false, colour: "var(--color-clay-blue)" },
    { key: "leave", active: false, colour: "var(--color-clay-mint)" },
    { key: "payroll", active: false, colour: "var(--color-clay-yellow)" },
  ] as const;
  const viewAs = env.demoMode
    ? {
        currentEmail: user.email,
        label: t("viewAs.label"),
        heading: t("viewAs.heading"),
        hint: t("viewAs.hint"),
        items: PERSONAS.map((p) => ({ ...p, roleLabel: t(`role.${p.role}`), note: t(`viewAs.note.${p.code}`) })),
      }
    : null;
  // Sections inside Performance depend on what this person does.
  const sections = [
    ...(user.role === "hr"
      ? [
          { key: "dashboard", href: "/hr", exact: true },
          { key: "reviews", href: "/hr/reviews" },
          { key: "fairness", href: "/hr/fairness" },
          { key: "calibration", href: "/hr/calibration" },
          { key: "people", href: "/hr/people" },
        ]
      : []),
    ...(user.managesPeople ? [{ key: "team", href: "/team", exact: true }] : []),
    ...(user.managesPeople && user.role !== "hr" ? [{ key: "calibration", href: "/team/calibration" }] : []),
    { key: "me", href: "/me" },
  ];

  return (
    <div className="flex min-h-screen gap-4 p-3 sm:p-4">
      <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col rounded-[24px] bg-surface p-4 shadow-card md:flex">
        <div className="px-2 pt-1">
          <p className="t-h3 text-brand-ink">{t("app.company")}</p>
          <p className="t-small text-ink-3">{t("app.product")}</p>
        </div>
        <nav className="mt-8 space-y-1.5" aria-label="Modules">
          {modules.map((m) => {
            const dot = <span aria-hidden className="h-3.5 w-3.5 rounded-full shadow-[inset_-1px_-2px_0_rgb(0_0_0/0.12),inset_1px_1px_0_rgb(255_255_255/0.6)]" style={{ background: m.colour }} />;
            return m.active ? (
              <div key={m.key}>
                <p className="flex min-h-11 items-center gap-3 px-3 text-[15px] font-black text-ink">
                  {dot}
                  {t(`nav.${m.key}`)}
                </p>
                <div className="ml-[18px] space-y-1 border-l-2 border-line pl-3">
                  {sections.map((s) => (
                    <NavLink key={s.href} href={s.href} exact={"exact" in s}>
                      {t(`nav.${s.key}`)}
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : (
              <span key={m.key} aria-disabled="true" title={t("nav.notInPrototype")} className="flex min-h-11 cursor-not-allowed items-center gap-3 rounded-[14px] px-3 text-[15px] font-bold text-ink-3">
                <span className="opacity-50">{dot}</span>
                {t(`nav.${m.key}`)}
                <span className="sr-only">({t("nav.notInPrototype")})</span>
              </span>
            );
          })}
        </nav>
        {/* Who is signed in, and the controls that belong to them. */}
        <div className="mt-auto space-y-3 border-t-2 border-line pt-4">
          {viewAs && <ViewAsMenu {...viewAs} placement="up" block />}
          <div className="flex items-center gap-3 px-1">
            <Avatar name={user.fullName} size={40} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[14px] font-extrabold">{user.fullName}</p>
              <p className="truncate text-[12px] font-bold text-ink-3">{user.title}</p>
            </div>
            <Badge tone="brand">{t(`role.${user.role}`)}</Badge>
          </div>
          <div className="flex items-center justify-between gap-2">
            <LocaleSwitch />
            <form action="/auth/signout" method="post">
              <button className={buttonClass({ variant: "ghost", size: "sm" })}>{t("app.signOut")}</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="mx-auto flex w-full max-w-[1680px] min-w-0 flex-1 flex-col">
        {/* Phones only: the sidebar is hidden, so its controls move to a compact top bar. */}
        <header className="flex items-center justify-between gap-2 px-1 py-1 md:hidden">
          <p className="t-h3 truncate text-brand-ink">{t("app.company")}</p>
          <div className="flex items-center gap-2">
            {viewAs && <ViewAsMenu {...viewAs} />}
            <LocaleSwitch />
            <form action="/auth/signout" method="post">
              <button className={buttonClass({ variant: "secondary", size: "sm" })}>{t("app.signOut")}</button>
            </form>
          </div>
        </header>
        <nav aria-label={t("nav.performance")} className="-mx-1 flex gap-1 overflow-x-auto px-1 pt-2 [scrollbar-width:none] md:hidden">
          {sections.map((s) => (
            <NavLink key={s.href} href={s.href} exact={"exact" in s}>
              <span className="whitespace-nowrap">{t(`nav.${s.key}`)}</span>
            </NavLink>
          ))}
        </nav>
        <main className="flex-1 px-1 pt-4 pb-10 sm:px-2 md:pt-2 lg:pl-0">{children}</main>
      </div>
    </div>
  );
}
