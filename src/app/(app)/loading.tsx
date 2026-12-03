import { getTranslations } from "next-intl/server";
import { CardSkeleton, HeaderSkeleton, LoadingRegion, StatsSkeleton } from "@/shared/ui/skeletons";

/** Shown instantly while any page in the app loads. */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <HeaderSkeleton action={false} />
      <StatsSkeleton />
      <div className="grid gap-6 xl:grid-cols-2">
        <CardSkeleton rows={4} />
        <CardSkeleton rows={4} />
      </div>
    </LoadingRegion>
  );
}
