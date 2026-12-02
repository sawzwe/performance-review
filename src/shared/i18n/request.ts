import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export const LOCALES = ["en", "th"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "locale";

// Language lives in a cookie (not the URL) so routes stay /hr, /team, /me.
export default getRequestConfig(async () => {
  const store = await cookies();
  const fromCookie = store.get(LOCALE_COOKIE)?.value;
  const fallback = (process.env.NEXT_PUBLIC_DEFAULT_LOCALE as Locale) || "en";
  const locale: Locale = LOCALES.includes(fromCookie as Locale) ? (fromCookie as Locale) : fallback;
  const messages = (await import(`../../../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Bangkok" };
});
