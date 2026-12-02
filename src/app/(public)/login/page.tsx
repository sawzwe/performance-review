import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { DEMO_PASSWORD, PERSONAS } from "@/features/auth/demo";
import { env } from "@/shared/config/env";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const tw = await getTranslations("welcome");
  const { as } = await searchParams;
  const persona = PERSONAS.find((p) => p.key === as);
  return (
    <div className="mx-auto grid max-w-4xl gap-10 md:grid-cols-2">
      <section>
        <p className="label mb-2">{persona ? tw(`personas.${persona.key}.title`) : tw("label")}</p>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">{t("title")}</h1>
        <LoginForm email={persona?.email} password={persona && env.demoMode ? DEMO_PASSWORD : undefined} />
        <p className="mt-6 text-sm">
          <Link href="/welcome" className="text-accent hover:underline">← {t("back")}</Link>
        </p>
      </section>
      {env.demoMode && (
        <aside className="h-fit rounded-lg bg-panel p-5 text-sm">
          <p className="label mb-3">{t("demoAccounts")}</p>
          <ul className="space-y-2">
            {PERSONAS.map((p) => (
              <li key={p.key} className="flex flex-wrap justify-between gap-x-3">
                <Link href={`/login?as=${p.key}`} className="font-medium hover:underline">{p.email}</Link>
                <span className="text-mute">{tw(`personas.${p.key}.title`)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-mute">Password: <code className="rounded bg-white px-1">{DEMO_PASSWORD}</code></p>
        </aside>
      )}
    </div>
  );
}
