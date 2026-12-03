import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";

/**
 * App shell: a sidebar of HR modules (only Performance is built in this prototype)
 * and a top bar with who is signed in.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const t = await getTranslations();
  const modules = [
    { key: "performance", active: true },
    { key: "employees", active: false },
    { key: "leave", active: false },
    { key: "payroll", active: false },
  ] as const;

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line px-4 py-5 md:flex">
        <div className="px-2">
          <p className="text-sm font-semibold">{t("app.company")}</p>
          <p className="text-xs text-mute">{t("app.product")}</p>
        </div>
        <nav className="mt-8 space-y-1" aria-label="Modules">
          {modules.map((m) =>
            m.active ? (
              <Link key={m.key} href="/" aria-current="page" className="block rounded-md bg-panel px-3 py-2 text-sm font-medium">
                {t(`nav.${m.key}`)}
              </Link>
            ) : (
              <span key={m.key} title={t("nav.notInPrototype")} className="block cursor-not-allowed rounded-md px-3 py-2 text-sm text-mute/60">
                {t(`nav.${m.key}`)}
              </span>
            ),
          )}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 sm:px-8">
          <p className="text-sm font-semibold md:hidden">{t("app.product")}</p>
          <div className="ml-auto flex items-center gap-4">
            <LocaleSwitch />
            <div className="text-right text-sm leading-tight">
              <p className="font-medium">{user.fullName}</p>
              <p className="text-xs text-mute">{t(`role.${user.role}`)} · {user.title}</p>
            </div>
            <form action="/auth/signout" method="post">
              <button className="min-h-9 rounded-md border border-line px-3 text-sm font-medium hover:border-ink">{t("app.signOut")}</button>
            </form>
          </div>
        </header>
        <main className="flex-1 px-5 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
