import { getTranslations } from "next-intl/server";
import { CardSkeleton, HeaderSkeleton, LoadingRegion, StatsSkeleton, TabsSkeleton } from "@/shared/ui/skeletons";

export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <HeaderSkeleton action={false} />
      <StatsSkeleton />
      <TabsSkeleton />
      <CardSkeleton rows={2} />
      <CardSkeleton rows={2} />
    </LoadingRegion>
  );
}
