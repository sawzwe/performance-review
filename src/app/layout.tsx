import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/noto-sans-thai/400.css";
import "@fontsource/noto-sans-thai/600.css";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";

// Fonts are self-hosted from npm (no network needed at build time).
export const metadata: Metadata = {
  title: "Performance Review · Lotus Ridge demo",
  description: "Fair annual reviews: goals, check-ins, reviews and a fairness engine that flags rating bias.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className="h-full">
      <body className="min-h-full bg-bg text-ink">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
