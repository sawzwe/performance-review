import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { DEMO_ACCOUNT } from "@/features/auth/demo";
import { env } from "@/shared/config/env";
import { Badge, ClayArt } from "@/shared/ui";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations();
  const noProfile = (await searchParams).error === "no_profile";
  return (
    <div className="grid min-h-screen gap-4 p-3 sm:p-4 lg:grid-cols-[1.05fr_1fr]">
      {/* Left: who this is for. Hidden on small screens so the form comes first. */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-[28px] bg-brand-soft p-12 lg:flex">
        <p className="t-h3 text-brand-ink">{t("app.company")}</p>
        <div className="max-w-md">
          <ClayArt variant="hero" className="mb-10" />
          <Badge tone="brand" dot className="bg-surface!">{t("login.internal")}</Badge>
          <h1 className="t-display mt-4">{t("app.product")}</h1>
          <p className="mt-3 text-lg leading-relaxed font-semibold text-ink-2">{t("login.tagline")}</p>
        </div>
        <p className="t-small max-w-md text-ink-2">{t("app.prototype")}</p>
      </aside>

      {/* Right: sign in */}
      <main className="flex flex-col px-3 py-3 sm:px-8">
        <div className="flex items-center justify-between">
          <p className="t-h3 text-brand-ink lg:invisible">{t("app.company")}</p>
          <LocaleSwitch />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div className="lg:hidden">
            <ClayArt variant="small" className="mb-6" />
            <Badge tone="brand" dot>{t("login.internal")}</Badge>
          </div>
          <h2 className="t-h1 mt-4 lg:mt-0">{t("login.title")}</h2>
          <p className="t-body mt-2 text-ink-2">{t("login.subtitle")}</p>
          {noProfile && (
            <p role="alert" className="t-small mt-6 rounded-2xl bg-danger-soft px-4 py-3 font-semibold text-danger">{t("login.noProfile")}</p>
          )}
          <div className="mt-8">
            <LoginForm demo={env.demoMode ? DEMO_ACCOUNT : null} />
          </div>
          <p className="t-small mt-8 text-ink-3">{t("login.restricted")}</p>
        </div>
        <p className="t-small text-ink-3 lg:hidden">{t("app.prototype")}</p>
      </main>
    </div>
  );
}
