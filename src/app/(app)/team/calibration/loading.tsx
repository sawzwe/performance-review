import { getTranslations } from "next-intl/server";
import { CardSkeleton, HeaderSkeleton, LoadingRegion, StepsSkeleton, TableSkeleton } from "@/shared/ui/skeletons";

export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-6">
      <HeaderSkeleton action={false} />
      <StepsSkeleton />
      <CardSkeleton rows={2} />
      <TableSkeleton rows={6} />
    </LoadingRegion>
  );
}
