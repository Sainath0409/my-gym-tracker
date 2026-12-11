import { Suspense } from "react";
import { PlannerView } from "@/components/planner-view";
import { Skeleton } from "@/components/ui/skeleton";

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      }
    >
      <PlannerView />
    </Suspense>
  );
}
