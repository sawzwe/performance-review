import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { DEMO_ACCOUNT } from "@/features/auth/demo";
import { env } from "@/shared/config/env";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";

export default async function LoginPage() {
  const t = await getTranslations();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left: who this is for. Hidden on small screens to keep the form first. */}
      <aside className="hidden flex-col justify-between bg-panel p-12 lg:flex">
        <p className="text-sm font-semibold">{t("app.company")}</p>
        <div className="max-w-md">
          <p className="mb-4 inline-block rounded-full border border-ink/15 px-3 py-1 text-xs font-medium">{t("login.internal")}</p>
          <h1 className="text-4xl font-bold tracking-tight">{t("app.product")}</h1>
          <p className="mt-4 text-lg text-mute">{t("login.tagline")}</p>
        </div>
        <p className="max-w-md text-xs text-mute">{t("app.prototype")}</p>
      </aside>

      {/* Right: sign in */}
      <main className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex justify-end">
          <LocaleSwitch />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <p className="mb-6 text-sm font-semibold lg:hidden">{t("app.company")} · {t("app.product")}</p>
          <h2 className="text-2xl font-bold tracking-tight">{t("login.title")}</h2>
          <p className="mt-2 text-sm text-mute lg:hidden">{t("login.subtitle")}</p>
          <div className="mt-8">
            <LoginForm demo={env.demoMode ? DEMO_ACCOUNT : null} />
          </div>
          <p className="mt-8 text-xs leading-relaxed text-mute">{t("login.restricted")}</p>
        </div>
        <p className="text-xs text-mute lg:hidden">{t("app.prototype")}</p>
      </main>
    </div>
  );
}
