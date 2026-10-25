import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export default function BillingLoading() {
  return (
    <main className="ds-page">
      <div className="ds-page-content max-w-3xl">
        {/* Header */}
        <LoadingRegion label="Loading billing…" className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-48" />
        </LoadingRegion>

        {/* Current plan */}
        <section className="ds-settings-section" aria-hidden="true">
          <Skeleton className="h-5 w-32" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-5 w-36" />
          </div>
        </section>

        {/* Credits */}
        <section className="ds-settings-section" aria-hidden="true">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-4 w-44" />
        </section>

        {/* Plan features */}
        <section className="ds-settings-section" aria-hidden="true">
          <Skeleton className="h-5 w-36" />
          <div className="flex flex-col gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-sm" />
                <Skeleton className="h-4 w-48" />
              </div>
            ))}
          </div>
        </section>

        {/* Change plan */}
        <section className="ds-settings-section" aria-hidden="true">
          <Skeleton className="h-5 w-28" />
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-10 w-32 rounded-full" />
            <Skeleton className="h-10 w-32 rounded-full" />
          </div>
        </section>
      </div>
    </main>
  );
}
