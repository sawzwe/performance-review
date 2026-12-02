import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { countIncluded, listCycles } from "@/features/cycles/service";
import { CreateCycleForm } from "@/features/cycles/components/CreateCycleForm";
import { Badge, PageHeader, Section, table } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

export default async function CyclesPage() {
  await requireRole("hr");
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const cycles = await listCycles(db);
  const counts = await countIncluded(db, cycles.map((c) => c.id));
  return (
    <>
      <PageHeader label={t("cycles.label")} title={t("cycles.title")} />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Section>
          <div className={table.wrap}>
            <table className={table.table}>
              <thead><tr><th className={table.th}>{t("cycles.name")}</th><th className={table.th}>{t("cycles.period")}</th><th className={table.th}>{t("cycles.status")}</th><th className={`${table.th} text-right`}>{t("cycles.people")}</th></tr></thead>
              <tbody>
                {cycles.map((c) => (
                  <tr key={c.id}>
                    <td className={table.td}><Link href={`/hr/cycles/${c.id}`} className="font-semibold hover:underline">{c.name}</Link></td>
                    <td className={`${table.td} whitespace-nowrap text-mute`}>{fmtDate(c.period_start, locale)} – {fmtDate(c.period_end, locale)}</td>
                    <td className={table.td}><Badge tone={c.status === "published" ? "good" : c.status === "reviewing" ? "accent" : "neutral"}>{t(`status.cycle.${c.status}`)}</Badge></td>
                    <td className={`${table.td} ${table.num}`}>{counts.get(c.id) ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <Section title={t("cycles.create")}>
          <p className="mb-4 text-sm text-mute">{t("cycles.createHint")}</p>
          <CreateCycleForm />
        </Section>
      </div>
    </>
  );
}
