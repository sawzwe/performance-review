import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { EmployeeResult } from "../engine";
import type { Person } from "@/features/people/repo";
import { Badge, Empty, scoreTone } from "@/shared/ui";

/** High/low performer list with a one-line, human-readable reason per person. */
export async function PerformerList({ items, people }: { items: EmployeeResult[]; people: Map<string, Person> }) {
  const t = await getTranslations();
  if (!items.length) return <Empty>{t("common.none")}</Empty>;
  return (
    <ol className="divide-y divide-line">
      {items.map((e) => {
        const p = people.get(e.employeeId);
        const bits: string[] = [];
        if (e.percentile !== null) bits.push(e.percentile >= 50 ? `top ${Math.max(1, 100 - e.percentile)}%` : `bottom ${Math.max(1, e.percentile)}%`);
        if (e.evidence.goalsTotal) bits.push(`${e.evidence.goalsDone}/${e.evidence.goalsTotal} ${t("person.goals").toLowerCase()}`);
        return (
          <li key={e.employeeId} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0">
              <Link href={`/people/${e.employeeId}`} className="font-semibold hover:underline">{p?.fullName}</Link>
              <p className="text-xs text-mute">{p?.title} · {p?.department}</p>
              <p className="mt-1 flex flex-wrap gap-1 text-xs">
                <span className="text-mute">{bits.join(" · ")}</span>
                {e.evidence.crossTeam > 0 && <Badge tone="accent">{t("person.crossTeam")}</Badge>}
                {e.evidence.stretch > 0 && <Badge tone="accent">{t("person.stretch")}</Badge>}
                {e.rawScore !== null && e.finalScore !== null && Math.abs(e.finalScore - e.rawScore) >= 0.1 && (
                  <Badge tone="warn" title={e.explanation.join(" ")}>{e.finalScore > e.rawScore ? "↑" : "↓"} {Math.abs(e.finalScore - e.rawScore).toFixed(2)}</Badge>
                )}
                {e.evidenceFlag && <Badge tone="bad">{t(`status.flag.${e.evidenceFlag}`)}</Badge>}
                {e.tied && <Badge>=</Badge>}
              </p>
            </div>
            <Badge tone={scoreTone(e.finalScore)}><span className="num">{e.finalScore?.toFixed(2)}</span></Badge>
          </li>
        );
      })}
    </ol>
  );
}
