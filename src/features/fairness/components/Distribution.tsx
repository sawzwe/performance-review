import { getTranslations } from "next-intl/server";
import type { Distribution } from "../engine";

/** Rating distribution as horizontal bars, with the guide curve marked. */
export async function DistributionBars({ data }: { data: Distribution[] }) {
  const t = await getTranslations("rating");
  const max = Math.max(0.45, ...data.map((d) => Math.max(d.share, d.guideShare)));
  return (
    <div className="space-y-2" role="table" aria-label="Rating distribution">
      {data.map((d) => (
        <div key={d.rating} role="row" className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm">
          <span role="cell" className="truncate">{d.rating} · {t(String(d.rating))}</span>
          <span role="cell" className="relative h-5 rounded bg-panel">
            <span className="absolute inset-y-0 left-0 rounded bg-ink" style={{ width: `${(d.share / max) * 100}%` }} />
            <span className="absolute inset-y-[-3px] w-0.5 bg-mute/60" style={{ left: `${(d.guideShare / max) * 100}%` }} title={`Guide ${Math.round(d.guideShare * 100)}%`} />
          </span>
          <span role="cell" className="num text-right">{d.count}</span>
        </div>
      ))}
    </div>
  );
}
