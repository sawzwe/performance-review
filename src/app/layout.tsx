import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "@fontsource/noto-sans-thai/600.css";
import "@fontsource/noto-sans-thai/800.css";
import { Suspense } from "react";
import { NextIntlClientProvider } from "next-intl";
import { NavProgress } from "@/shared/ui/NavProgress";
import { getLocale } from "next-intl/server";
import "./globals.css";

// Fonts are self-hosted from npm (no network needed at build time).
export const metadata: Metadata = {
  title: "Performance Review · Ridge",
  description: "Internal performance review tool (prototype with fictional data).",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  // suppressHydrationWarning: browser extensions (e.g. Storylane) add classes to <html> before React loads.
  return (
    <html lang={locale} className="h-full" suppressHydrationWarning>
      <body className="min-h-full">
        {/* Top loading bar for every navigation (needs Suspense: it reads the URL's search params). */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
