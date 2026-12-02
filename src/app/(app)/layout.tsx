import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { env } from "@/shared/config/env";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";
import { NavLink } from "@/shared/ui/NavLink";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const t = await getTranslations();
  const links = [
    ...(user.role === "hr" ? [{ href: "/hr", label: t("nav.overview") }, { href: "/hr/cycles", label: t("nav.cycles") }, { href: "/hr/fairness", label: t("nav.fairness") }] : []),
    ...(user.managesPeople ? [{ href: "/team", label: t("nav.myTeam") }] : []),
    { href: "/me", label: t("nav.myPerformance") },
  ];
  return (
    <div className="min-h-screen">
      {env.demoMode && <div className="bg-ink px-4 py-1.5 text-center text-xs text-white">{t("app.demoBanner")}</div>}
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
          <Link href="/" className="text-sm font-bold tracking-tight">{t("app.name")}</Link>
          <nav className="flex flex-1 flex-wrap gap-1" aria-label="Main">
            {links.map((l) => <NavLink key={l.href} href={l.href}>{l.label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-3">
            <LocaleSwitch />
            <div className="hidden text-right text-xs leading-tight sm:block">
              <p className="font-semibold">{user.fullName}</p>
              <p className="text-mute">{t(`role.${user.role}`)} · {user.title}</p>
            </div>
            <form action="/auth/signout" method="post">
              <button className="min-h-8 rounded px-2 text-xs font-medium text-mute hover:text-ink">{t("app.signOut")}</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
