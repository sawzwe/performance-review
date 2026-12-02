import { getTranslations } from "next-intl/server";
import { LocaleSwitch } from "@/shared/ui/LocaleSwitch";

export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("app");
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8">
      <header className="mb-10 flex items-center justify-between">
        <p className="text-sm font-bold tracking-tight">{t("name")}</p>
        <LocaleSwitch />
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-line pt-4 text-xs text-mute">{t("demoBanner")}</footer>
    </div>
  );
}
