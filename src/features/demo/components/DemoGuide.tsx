import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import type { CurrentUser } from "@/shared/auth/session";
import { PERSONAS } from "@/features/auth/demo";
import { getPendingDecisions } from "@/features/cycles/progress.service";
import { demoStep, TOTAL, type DemoState } from "../guide";
import { DemoGuidePanel } from "./DemoGuidePanel";

/**
 * Demo mode only: a small pill on every page saying which step of the story you're on,
 * who does it, where, and which button to press (highlighted on the page). Anyone can
 * follow the whole year without reading the README first.
 */
export async function DemoGuide({ user }: { user: CurrentUser }) {
  const [t, db] = await Promise.all([getTranslations("demoGuide"), createClient()]);
  const { data } = await db.rpc("demo_state");
  if (!data) return null;
  const state = data as unknown as DemoState;
  const pending = user.role === "hr" && state.status === "reviewing" && state.missing === 0 ? await getPendingDecisions() : null;
  const step = demoStep(state, pending);
  const me = PERSONAS.find((p) => p.email === user.email)?.code ?? null;
  const name = (code: string) => PERSONAS.find((p) => p.code === code)?.name.split(" ")[0] ?? code;

  return (
    <DemoGuidePanel
      key={step.key}
      stepKey={step.key}
      n={step.n}
      total={TOTAL}
      texts={{
        title: t(`step.${step.key}.title`),
        body: t(`step.${step.key}.body`),
        scene: t(`step.${step.key}.scene`),
        action: t(`step.${step.key}.action`),
        whoLine: step.who ? t(`who.${step.who}`) : "",
        welcome: step.key === "startCycle" ? t("welcome") : null,
      }}
      who={step.who ? { code: step.who, name: name(step.who), isMe: me === step.who } : null}
      href={step.href}
      targets={step.targets}
      skip={step.skip}
      people={step.who || step.skip ? [] : (["E011", "E010", "E002"] as const).map((c) => ({ code: c, name: name(c), isMe: me === c }))}
      labels={{
        guide: t("label"),
        stepOf: t("stepOf", { n: step.n, total: TOTAL }),
        you: t("you"),
        switchTo: t("switchTo", { name: step.who ? name(step.who) : "" }),
        goThere: t("goThere"),
        hide: t("hide"),
        show: t("show"),
        more: t("more"),
        letsGo: t("letsGo"),
        gotIt: t("gotIt"),
        replay: t("replay"),
        youAre: t("youAre"),
        skip: t("skip"),
        switchPerson: t("switchPerson"),
        turnOf: t("turnOf", { name: step.who ? name(step.who) : "" }),
        notNow: t("notNow"),
      }}
    />
  );
}
