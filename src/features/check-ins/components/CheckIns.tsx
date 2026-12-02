import { getLocale, getTranslations } from "next-intl/server";
import type { CheckIn } from "../repo";
import type { Person } from "@/features/people/repo";
import { Empty } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

export async function CheckInList({ items, people }: { items: CheckIn[]; people: Map<string, Person> }) {
  const t = await getTranslations("person");
  const locale = await getLocale();
  if (!items.length) return <Empty>{(await getTranslations("summary"))("noCheckIns")}</Empty>;
  return (
    <ol className="space-y-4">
      {items.map((c) => (
        <li key={c.id} className="border-l-2 border-line pl-4">
          <p className="text-xs text-mute">
            <span className="num">{fmtDate(c.held_on, locale)}</span> · {people.get(c.author_id)?.fullName}
            {c.mood != null && <span> · {t("mood")}: <span className={c.mood <= 2 ? "text-bad" : c.mood >= 4 ? "text-good" : ""}>{c.mood}/5</span></span>}
          </p>
          {c.highlights && <p className="mt-1 text-sm">{c.highlights}</p>}
          {c.blockers && <p className="mt-1 text-sm text-bad"><span className="font-medium">{t("blockers")}:</span> {c.blockers}</p>}
          {c.next_steps && <p className="mt-1 text-sm text-mute"><span className="font-medium">{t("nextSteps")}:</span> {c.next_steps}</p>}
        </li>
      ))}
    </ol>
  );
}
