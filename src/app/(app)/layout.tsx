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
  // Sections inside Performance depend on what this person does.
  const sections = [
    ...(user.role === "hr"
      ? [
          { key: "dashboard", href: "/hr", exact: true },
          { key: "fairness", href: "/hr/fairness" },
          { key: "people", href: "/hr/people" },
        ]
      : []),
    ...(user.managesPeople ? [{ key: "team", href: "/team" }] : []),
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
        <p className="t-small mt-auto px-2 text-ink-3">{t("app.prototype")}</p>
      </aside>

      <div className="mx-auto flex w-full max-w-[1680px] min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 px-1 py-1 sm:px-2 lg:pl-0">
          <p className="t-h3 truncate text-brand-ink md:hidden">{t("app.company")}</p>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {env.demoMode && (
              <ViewAsMenu
                currentEmail={user.email}
                label={t("viewAs.label")}
                heading={t("viewAs.heading")}
                hint={t("viewAs.hint")}
                items={PERSONAS.map((p) => ({ ...p, roleLabel: t(`role.${p.role}`), note: t(`viewAs.note.${p.code}`) }))}
              />
            )}
            <LocaleSwitch />
            <div className="flex items-center gap-3 rounded-full bg-surface p-1 shadow-card sm:pr-4">
              <Avatar name={user.fullName} size={36} />
              <div className="hidden leading-tight sm:block">
                <p className="text-[14px] font-extrabold">{user.fullName}</p>
                <p className="text-[12px] font-bold text-ink-3">{user.title}</p>
              </div>
              <Badge tone="brand" className="max-lg:hidden">{t(`role.${user.role}`)}</Badge>
            </div>
            <form action="/auth/signout" method="post">
              <button className={buttonClass({ variant: "secondary", size: "sm" })}>{t("app.signOut")}</button>
            </form>
          </div>
        </header>
        <main className="flex-1 px-1 pt-6 pb-10 sm:px-2 lg:pl-0">{children}</main>
      </div>
    </div>
  );
}
