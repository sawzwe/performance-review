import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { BackSkeleton, LoadingRegion } from "@/shared/ui/skeletons";

/** The self review: progress, then one question. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="mx-auto max-w-2xl space-y-5">
      <BackSkeleton />
      <Skeleton className="h-8 w-72 max-w-full" />
      <Skeleton className="h-3 w-full rounded-full" />
      <div className="space-y-3 rounded-xl bg-surface p-5 shadow-card">
        <Skeleton className="h-6 w-60 max-w-full" />
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full rounded-[14px]" />)}
      </div>
    </LoadingRegion>
  );
}
