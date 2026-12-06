import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { today } from "@/shared/format";
import { loadDirectory } from "@/features/people/service";
import { PeopleTable } from "@/features/people/components/PeopleTable";
import { AddPersonDialog } from "@/features/people/components/AddPersonDialog";

export default async function PeoplePage() {
  await requireRole("hr");
  const t = await getTranslations("people");
  const d = await loadDirectory(await createClient());
  const managers = d.rows.filter((r) => r.active && (r.reports > 0 || ["lead", "manager", "head"].includes(r.seniority))).map((r) => ({ id: r.id, name: r.name, title: r.title }));
  return (
    <div className="fade-in space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="t-h1">{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <AddPersonDialog departments={d.departments} managers={managers} today={today()} />
        </div>
      </header>
      <PeopleTable rows={d.rows} today={today()} cycleName={d.cycle?.name ?? null} />
    </div>
  );
}
