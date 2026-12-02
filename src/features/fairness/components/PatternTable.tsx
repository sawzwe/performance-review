import { getTranslations } from "next-intl/server";
import type { ReviewerStats } from "../engine";
import type { Person } from "@/features/people/repo";
import { Badge, table } from "@/shared/ui";

export async function PatternTable({ reviewers, people, showExplanation = false }: { reviewers: ReviewerStats[]; people: Map<string, Person>; showExplanation?: boolean }) {
  const t = await getTranslations();
  const rows = [...reviewers].sort((a, b) => Math.abs(b.bias) - Math.abs(a.bias));
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead>
          <tr>
            <th className={table.th}>{t("fairness.manager")}</th>
            <th className={`${table.th} text-right`}>{t("fairness.reviews")}</th>
            <th className={`${table.th} text-right`}>{t("fairness.average")}</th>
            <th className={`${table.th} text-right`}>{t("fairness.spread")}</th>
            <th className={`${table.th} text-right`}>{t("fairness.vsCompany")}</th>
            <th className={table.th}>{t("cycles.flags")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = people.get(r.reviewerId);
            return (
              <tr key={r.reviewerId}>
                <td className={table.td}>
                  <p className="font-medium">{p?.fullName}</p>
                  <p className="text-xs text-mute">{p?.department}</p>
                  {showExplanation && <p className="mt-1 max-w-xl text-xs text-mute">{r.explanation}</p>}
                </td>
                <td className={`${table.td} ${table.num}`}>{r.n}</td>
                <td className={`${table.td} ${table.num}`}>{r.mean.toFixed(2)}</td>
                <td className={`${table.td} ${table.num}`}>{r.sd.toFixed(2)}</td>
                <td className={`${table.td} ${table.num} ${r.flags.includes("lenient") ? "text-bad" : r.flags.includes("harsh") ? "text-warn" : ""}`}>{r.bias > 0 ? "+" : ""}{r.bias.toFixed(2)}</td>
                <td className={table.td}>
                  <span className="flex flex-wrap gap-1">
                    {r.flags.length === 0 && <Badge tone="good">OK</Badge>}
                    {r.flags.map((f) => <Badge key={f} tone={f === "small_team" ? "neutral" : f === "lenient" ? "bad" : "warn"}>{t(`status.flag.${f}`)}</Badge>)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
