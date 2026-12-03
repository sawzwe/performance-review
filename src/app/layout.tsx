import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/noto-sans-thai/400.css";
import "@fontsource/noto-sans-thai/600.css";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";

// Fonts are self-hosted from npm (no network needed at build time).
export const metadata: Metadata = {
  title: "Performance Review · Lotus Ridge",
  description: "Internal performance review tool (prototype with fictional data).",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  // suppressHydrationWarning: browser extensions (e.g. Storylane) add classes to <html> before React loads.
  return (
    <html lang={locale} className="h-full" suppressHydrationWarning>
      <body className="min-h-full bg-bg text-ink">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
