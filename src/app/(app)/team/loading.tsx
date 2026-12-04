import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/shared/ui";
import { HeaderSkeleton, LoadingRegion, RowsSkeleton, StepsSkeleton } from "@/shared/ui/skeletons";

/** The manager's review cycle: steps, filters, then the team. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <HeaderSkeleton action={false} />
      <StepsSkeleton />
      <div className="flex flex-wrap gap-1.5">
        {[96, 150, 160, 130].map((w) => <Skeleton key={w} className="h-10 rounded-full" style={{ width: w }} />)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl bg-surface p-4 shadow-card">
            <RowsSkeleton rows={1} />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
