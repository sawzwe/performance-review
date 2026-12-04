import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { BackSkeleton, CardSkeleton, LoadingRegion } from "@/shared/ui/skeletons";

/** A review form: back, the person, then one card per goal and skill. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="mx-auto max-w-4xl space-y-6">
      <BackSkeleton />
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
      <CardSkeleton rows={2} />
      <CardSkeleton rows={2} />
      <CardSkeleton rows={2} />
    </LoadingRegion>
  );
}
