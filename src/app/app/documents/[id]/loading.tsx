import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export default function EditorLoading() {
  return (
    <LoadingRegion
      label="Loading editor…"
      className="flex min-h-dvh w-full min-w-0 flex-col"
    >
      <div
        aria-hidden="true"
        className="flex min-h-12 shrink-0 items-center gap-2 overflow-hidden border-b border-ds-border-subtle bg-ds-surface-base px-3 py-2"
      >
        <Skeleton className="h-7 w-7 shrink-0" />
        <Skeleton className="h-7 w-7 shrink-0" />
        <div className="mx-2 h-5 w-px bg-ds-border-subtle" aria-hidden="true" />
        <Skeleton className="h-7 w-24 shrink-0" />
        <Skeleton className="hidden h-7 w-20 shrink-0 sm:block" />
        <Skeleton className="hidden h-7 w-16 shrink-0 sm:block" />
        <div className="flex-1" />
        <Skeleton className="h-7 w-16 shrink-0" />
        <Skeleton className="h-7 w-7 shrink-0" />
      </div>

      <div aria-hidden="true" className="flex min-w-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col items-center bg-ds-surface-sunken px-4 py-6 sm:px-6">
          <div className="flex w-full max-w-5xl flex-col gap-6 bg-ds-surface-raised px-4 py-6 sm:px-10">
            <Skeleton className="h-8 w-3/4 bg-ds-surface-sunken" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-5 w-full bg-ds-surface-sunken" />
              <Skeleton className="h-5 w-5/6 bg-ds-surface-sunken" />
              <Skeleton className="h-5 w-full bg-ds-surface-sunken" />
              <Skeleton className="h-5 w-4/5 bg-ds-surface-sunken" />
            </div>
            <Skeleton className="h-40 w-full bg-ds-surface-sunken" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-5 w-full bg-ds-surface-sunken" />
              <Skeleton className="h-5 w-3/4 bg-ds-surface-sunken" />
              <Skeleton className="h-5 w-5/6 bg-ds-surface-sunken" />
            </div>
            <Skeleton className="h-32 w-full bg-ds-surface-sunken" />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
