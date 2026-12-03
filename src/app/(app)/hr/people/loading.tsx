import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { LoadingRegion, TableSkeleton } from "@/shared/ui/skeletons";

export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-40 rounded-[12px]" />
        <Skeleton className="h-11 w-36 rounded-[14px]" />
      </div>
      <div className="flex flex-wrap gap-2">
        {[280, 170, 140, 150].map((w) => <Skeleton key={w} className="h-11 rounded-[14px]" />).map((s, i) => <span key={i} style={{ width: [280, 170, 140, 150][i] }}>{s}</span>)}
      </div>
      <TableSkeleton rows={12} />
    </LoadingRegion>
  );
}
