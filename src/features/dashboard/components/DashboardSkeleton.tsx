import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { CardSkeleton, LoadingRegion } from "@/shared/ui/skeletons";

/** Placeholder shaped like the HR dashboard: header, timeline, 9-box + list, three charts. */
export async function DashboardSkeleton() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-72 rounded-[12px]" />
        <div className="flex gap-2">
          <Skeleton className="h-11 w-52 rounded-[14px]" />
          <Skeleton className="h-11 w-48 rounded-[14px]" />
        </div>
      </div>
      <div className="space-y-4 rounded-xl bg-surface p-5 shadow-card">
        <Skeleton className="h-5 w-56" />
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11 rounded-[12px]" />)}
        </div>
        <Skeleton className="h-8 w-full" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4 rounded-xl bg-surface p-5 shadow-card">
          <Skeleton className="h-5 w-40" />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-[112px] rounded-[16px]" />)}
          </div>
        </div>
        <CardSkeleton rows={4} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-4 rounded-xl bg-surface p-5 shadow-card">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-[150px] w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
