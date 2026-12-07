import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { Avatar, Badge, buttonClass, Logo } from "@/shared/ui";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";
import { NavLink } from "@/shared/ui/NavLink";
import { env } from "@/shared/config/env";
import { PERSONAS } from "@/features/auth/demo";
import { ViewAsMenu } from "@/features/auth/components/ViewAsMenu";
import { getCycleProgress, cycleHref } from "@/features/cycles/progress.service";
import { DemoGuide } from "@/features/demo/components/DemoGuide";
import { DemoResetButton } from "@/features/demo/components/DemoResetButton";

/**
 * App shell: a floating sidebar with the Performance module (the only one in this
 * prototype) and, at the bottom, who is signed in.
 * The sidebar follows the flow: HR runs the cycle, managers review their team,
 * everyone sees their own performance.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const t = await getTranslations();
  const isHr = user.role === "hr";
  const progress = isHr || user.managesPeople ? await getCycleProgress(user.employeeId) : null;
  const reviewing = progress?.cycle.status === "reviewing";
  const viewAs = env.demoMode
    ? {
        currentEmail: user.email,
        label: t("viewAs.label"),
        heading: t("viewAs.heading"),
        hint: t("viewAs.hint"),
        items: PERSONAS.map((p) => ({ ...p, roleLabel: t(`role.${p.role}`), note: t(`viewAs.note.${p.code}`) })),
      }
    : null;

  // HR: the dashboard, the cycle (all three steps in one item), people.
  // Managers: the cycle for their own team, and their own performance. Employees: their own.
  type Section = { key: string; href: string; exact?: boolean; match?: string[]; badge?: { count: number; label: string } };
  const cycleBadge = (n: number) => (reviewing ? { count: n, label: t("nav.badge", { n }) } : undefined);
  // A manager's badge: reviews left to write (while reviews are open) + goals waiting for them to agree.
  const managerTodo = (reviewing ? (progress?.myLeft ?? 0) : 0) + (progress?.goalsToAgree ?? 0);
  const managerBadge = managerTodo > 0 ? { count: managerTodo, label: t("nav.todo", { n: managerTodo }) } : undefined;
  const sections: Section[] = isHr
    ? [
        { key: "dashboard", href: "/hr", exact: true },
        { key: "reviewCycle", href: cycleHref(progress?.cycle.status, true), match: ["/hr/reviews", "/hr/fairness", "/hr/calibration"], badge: cycleBadge(progress?.missing ?? 0) },
        { key: "people", href: "/hr/people" },
      ]
    : [
        ...(user.managesPeople
          ? [{ key: "myTeam", href: progress?.goalsToAgree ? "/team" : cycleHref(progress?.cycle.status, false), match: ["/team"], badge: managerBadge }]
          : []),
        { key: "myPerformance", href: "/me" },
      ];
  const links = sections.map((s) => (
    <NavLink key={s.key} href={s.href} exact={s.exact} match={s.match} badge={s.badge}>
      {t(`nav.${s.key}`)}
    </NavLink>
  ));

  return (
    <div className="flex min-h-screen gap-4 p-3 sm:p-4">
      <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col rounded-[24px] bg-surface p-4 shadow-card md:flex">
        <Logo className="px-2 pt-1" />
        <nav className="mt-8" aria-label={t("nav.performance")}>
          <details open className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-[14px] px-3 text-[15px] font-black text-ink hover:bg-sunken [&::-webkit-details-marker]:hidden">
              <span aria-hidden className="h-3.5 w-3.5 rounded-full bg-clay-orange shadow-[inset_-1px_-2px_0_rgb(0_0_0/0.12),inset_1px_1px_0_rgb(255_255_255/0.6)]" />
              <span className="flex-1">{t("nav.performance")}</span>
              <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 text-ink-3 transition-transform group-open:rotate-180">
                <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="mt-1 ml-[18px] space-y-1 border-l-2 border-line pl-3">{links}</div>
          </details>
        </nav>
        {/* Who is signed in, and the controls that belong to them. */}
        <div className="mt-auto space-y-3 border-t-2 border-line pt-4">
          {/* Demo only: start the story again, from any page and as anyone. */}
          {env.demoMode && (
            <DemoResetButton
              labels={{ trigger: t("app.resetDemo"), title: t("calib.demo.resetTitle"), body: t("calib.demo.resetBody"), confirm: t("calib.demo.resetConfirm"), cancel: t("calib.cancel") }}
            />
          )}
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
          <Logo size="sm" compact />
          <div className="flex shrink-0 items-center gap-2">
            {viewAs && <ViewAsMenu {...viewAs} />}
            <LocaleSwitch />
            <form action="/auth/signout" method="post">
              <button className={buttonClass({ variant: "secondary", size: "sm" })}>{t("app.signOut")}</button>
            </form>
          </div>
        </header>
{/* One section only (an employee): the page title says it already, so no tab row. */}
        {sections.length > 1 && (
        <nav aria-label={t("nav.performance")} className="-mx-1 flex gap-1 overflow-x-auto px-1 pt-2 [scrollbar-width:none] md:hidden">
          {sections.map((s) => (
            <NavLink key={s.key} href={s.href} exact={s.exact} match={s.match} badge={s.badge}>
              <span className="whitespace-nowrap">{t(`nav.${s.key}`)}</span>
            </NavLink>
          ))}
        </nav>
        )}
        {/* Demo only: the guide pill floats at the top right, above the page. */}
        {env.demoMode && <DemoGuide user={user} />}
        <main className="flex-1 px-1 pt-4 pb-10 sm:px-2 md:pt-2 lg:pl-0">{children}</main>
      </div>
    </div>
  );
}
