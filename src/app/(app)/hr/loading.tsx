import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { CardSkeleton, HeaderSkeleton, LoadingRegion, StatsSkeleton } from "@/shared/ui/skeletons";

/** Dashboard-shaped placeholder: header, stage tracker, stats, attention + departments. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <HeaderSkeleton />
      <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-surface p-2 shadow-card">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-2.5 px-3 py-2.5">
            <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
            <Skeleton className="hidden h-3.5 w-24 sm:block" />
          </div>
        ))}
      </div>
      <StatsSkeleton />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <CardSkeleton rows={5} />
        <div className="space-y-6">
          <CardSkeleton bars={6} />
          <CardSkeleton bars={5} />
        </div>
      </div>
    </LoadingRegion>
  );
}
