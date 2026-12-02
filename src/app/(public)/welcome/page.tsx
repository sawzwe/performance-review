import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PERSONAS } from "@/features/auth/demo";

const FACTS = ["people", "cycles", "harsh", "late", "left", "transfer", "newJoiner", "goals"] as const;

export default async function WelcomePage() {
  const t = await getTranslations("welcome");
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section>
        <p className="label mb-3">{t("label")}</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("title")}</h1>
        <p className="mt-4 max-w-xl text-lg text-mute">{t("intro")}</p>

        <h2 className="mt-10 mb-3 text-lg font-semibold">{t("pickRole")}</h2>
        <ul className="divide-y divide-line border-y border-line">
          {PERSONAS.map((p) => (
            <li key={p.key}>
              <Link href={`/login?as=${p.key}`} className="group flex items-start justify-between gap-4 py-4 hover:bg-panel sm:px-3">
                <div className="min-w-0">
                  <p className="font-semibold">{t(`personas.${p.key}.title`)}</p>
                  <p className="text-sm text-mute">{t(`personas.${p.key}.hint`)}</p>
                </div>
                <span className="shrink-0 pt-0.5 text-sm font-medium text-accent group-hover:underline">{t("continue", { name: p.name.split(" ")[0] })} →</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link href="/login" className="text-accent hover:underline">{t("ownLogin")}</Link>
        </p>
      </section>

      <aside className="h-fit rounded-lg bg-panel p-6">
        <p className="label mb-2">{t("step")}</p>
        <h2 className="text-2xl font-bold tracking-tight">{t("readyTitle")}</h2>
        <p className="mt-2 text-sm text-mute">{t("readyIntro")}</p>
        <ul className="mt-5 space-y-3">
          {FACTS.map((f) => (
            <li key={f} className="flex gap-3 text-sm">
              <span aria-hidden className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good text-[11px] text-white">✓</span>
              <span>{t(`facts.${f}`)}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
