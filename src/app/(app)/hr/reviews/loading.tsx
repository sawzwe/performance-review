import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { LoadingRegion, TableSkeleton } from "@/shared/ui/skeletons";

export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <Skeleton className="h-8 w-40 rounded-[12px]" />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[52px] rounded-lg" />)}
      </div>
      <TableSkeleton rows={10} />
    </LoadingRegion>
  );
}
