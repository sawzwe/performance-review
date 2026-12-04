import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, Table, Td, Th, cx } from "@/shared/ui";
import type { loadCalibration } from "../calibration.service";

type Cal = NonNullable<Awaited<ReturnType<typeof loadCalibration>>>;

/** The four steps of the requirement change. They really are a sequence, so they're numbered. */
export async function CalibrationSteps({ status }: { status: string }) {
  const t = await getTranslations("calib.step");
  const current = status === "reviewing" ? 0 : status === "calibrating" ? 1 : status === "locked" ? 3 : status === "published" ? 4 : -1;
  const steps = ["reviews", "calibrate", "lock", "publish"] as const;
  return (
    <ol className="grid gap-2 sm:grid-cols-4" aria-label={t("label")}>
      {steps.map((s, i) => {
        // Calibrating is step 2; locking completes step 3, so a locked cycle is on step 4.
        const done = i < current;
        const now = i === current;
        return (
          <li key={s} aria-current={now ? "step" : undefined} className={cx("flex items-start gap-3 rounded-lg p-3.5", now ? "bg-brand-soft" : "bg-surface shadow-[inset_0_0_0_2px_var(--color-line)]")}>
            <span className={cx("num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-black", done ? "bg-ink text-white" : now ? "bg-brand text-ink shadow-[0_2px_0_var(--color-brand-lip)]" : "bg-line text-ink-3")}>
              {done ? "✓" : i + 1}
            </span>
            <span>
              <span className={cx("block text-[14px] font-extrabold", now ? "text-brand-ink" : done ? "text-ink" : "text-ink-3")}>{t(`${s}.name`)}</span>
              <span className="t-small block text-ink-3">{t(`${s}.who`)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Who has signed off, and when. */
export async function SignOffList({ managers }: { managers: Cal["managers"] }) {
  const [t, locale] = await Promise.all([getTranslations("calib"), getLocale()]);
  return (
    <ul className="space-y-2">
      {managers.map((m) => (
        <li key={m.id} className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <Avatar name={m.name} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-extrabold">{m.name}</p>
            <p className="t-small truncate text-ink-3">{m.note ?? m.department}</p>
          </div>
          {m.signedAt ? <Badge tone="success" dot>{t("signedOn", { date: fmtDate(m.signedAt, locale) })}</Badge> : <Badge tone="warning" dot>{t("notSigned")}</Badge>}
        </li>
      ))}
    </ul>
  );
}

/** Average calibrated score and rating counts per department: is the standard aligned across teams? */
export async function AlignmentTable({ depts }: { depts: Cal["depts"] }) {
  const t = await getTranslations("calib");
  const company = depts.reduce((a, d) => a + (d.avg ?? 0) * d.n, 0) / Math.max(1, depts.reduce((a, d) => a + d.n, 0));
  return (
    <Table caption={t("alignCaption")}>
      <thead>
        <tr>
          <Th>{t("col.department")}</Th>
          <Th numeric>{t("col.people")}</Th>
          <Th numeric>{t("col.average")}</Th>
          <Th numeric>{t("col.vsCompany")}</Th>
          {[5, 4, 3, 2, 1].map((n) => <Th key={n} numeric>{n}</Th>)}
        </tr>
      </thead>
      <tbody>
        {depts.map((d) => {
          const diff = d.avg === null ? null : d.avg - company;
          return (
            <tr key={d.name}>
              <Td className="font-extrabold whitespace-nowrap">{d.name}</Td>
              <Td numeric>{d.n}</Td>
              <Td numeric className="font-black">{d.avg?.toFixed(2) ?? "–"}</Td>
              <Td numeric>
                {diff === null ? "–" : <span className={cx("font-bold", Math.abs(diff) >= 0.4 ? "text-warning" : "text-ink-3")}>{diff > 0 ? "+" : ""}{diff.toFixed(2)}</span>}
              </Td>
              {d.byRating.map((c, i) => <Td key={i} numeric className={c ? "text-ink" : "text-ink-3"}>{c}</Td>)}
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** Every calibrated rating the viewer may see. */
export async function RatingsTable({ rows }: { rows: Cal["rows"] }) {
  const [t, tr] = await Promise.all([getTranslations("calib"), getTranslations("rating")]);
  return (
    <Table caption={t("ratingsCaption")}>
      <thead>
        <tr>
          <Th>{t("col.person")}</Th>
          <Th>{t("col.department")}</Th>
          <Th>{t("col.reviewer")}</Th>
          <Th numeric>{t("col.score")}</Th>
          <Th>{t("col.rating")}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td>
              <span className="flex items-center gap-3">
                <Avatar name={r.name} size={30} />
                <span className="font-extrabold whitespace-nowrap">{r.name}</span>
              </span>
            </Td>
            <Td className="whitespace-nowrap text-ink-2">{r.department}</Td>
            <Td className="whitespace-nowrap text-ink-2">{r.reviewer}</Td>
            <Td numeric className="whitespace-nowrap">
              <span className="font-black">{r.score?.toFixed(2) ?? "–"}</span>
              {r.adjusted && r.raw !== null && <span className="t-small block text-ink-3">{t("from", { raw: r.raw.toFixed(2) })}</span>}
            </Td>
            <Td className="whitespace-nowrap">
              {r.rating ? tr(String(r.rating)) : "–"} {!r.rankable && <Badge className="ml-1">{t("notRanked")}</Badge>}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
