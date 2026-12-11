import { Suspense } from "react";
import { LogForm } from "@/components/log-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function LogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-[520px] rounded-xl" />
        </div>
      }
    >
      <LogForm />
    </Suspense>
  );
}
