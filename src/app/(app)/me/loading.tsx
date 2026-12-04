import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { CardSkeleton, HeaderSkeleton, LoadingRegion } from "@/shared/ui/skeletons";

/** My performance: the steps card and goals on the left, profile and one-to-ones on the right. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="mx-auto max-w-6xl space-y-5">
      <HeaderSkeleton action={false} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
        <div className="space-y-5">
          <div className="space-y-4 rounded-xl bg-surface p-5 shadow-card">
            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="mx-auto h-8 w-8 rounded-full" />)}
            </div>
            <Skeleton className="h-6 w-64 max-w-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="h-12 w-56 rounded-[14px]" />
          </div>
          <CardSkeleton rows={4} />
        </div>
        <div className="space-y-5">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={2} />
        </div>
      </div>
    </LoadingRegion>
  );
}
