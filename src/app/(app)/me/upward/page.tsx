import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { Avatar, BackLink } from "@/shared/ui";
import { loadMyUpward } from "@/features/reviews/service";
import { UpwardForm } from "@/features/reviews/components/UpwardForm";

/** Upward review: me reviewing my manager. Anonymous; it doesn't change anyone's score. */
export default async function UpwardPage() {
  const user = await requireUser();
  const t = await getTranslations("upward");
  const tf = await getTranslations("form");
  const u = await loadMyUpward(await createClient(), user.employeeId);
  if (!u) notFound();
  return (
    <div className="fade-in mx-auto max-w-3xl space-y-6">
      <BackLink href="/me">{tf("backMe")}</BackLink>
      <header className="flex items-center gap-4">
        <Avatar name={u.manager.name} size={56} />
        <div>
          <h1 className="t-h1">{t("title", { name: u.manager.name })}</h1>
          <p className="t-body text-ink-2">{u.manager.title}, {u.cycle.name}</p>
        </div>
      </header>
      <UpwardForm d={{ cycleId: u.cycle.id, manager: u.manager, status: u.status, overall: u.overall, answers: u.answers }} />
    </div>
  );
}
