import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { BackSkeleton, CardSkeleton, LoadingRegion } from "@/shared/ui/skeletons";

/** A person's profile: back, who they are, then facts on the left and their year on the right. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <BackSkeleton />
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-44" />
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-6">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={2} />
        </div>
        <div className="space-y-6">
          <CardSkeleton rows={2} />
          <CardSkeleton rows={4} />
        </div>
      </div>
    </LoadingRegion>
  );
}
