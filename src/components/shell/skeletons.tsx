// Skeleton loaders shown by each route's loading.tsx while its server data loads.
import { Skeleton } from "@/components/ui/skeleton";

function HeaderSkeleton() {
  return (
    <div className="mb-6 space-y-2 border-b pb-5" aria-hidden>
      <Skeleton className="h-3 w-40" />
      <Skeleton className="h-7 w-72" />
      <Skeleton className="h-4 w-full max-w-xl" />
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-label="Loading">
      <HeaderSkeleton />
      {children}
    </div>
  );
}

export function StartSkeleton() {
  return (
    <Shell>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="space-y-4">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    </Shell>
  );
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Shell>
      <div className="mb-3 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-8 w-32" />
        ))}
      </div>
      <div className="space-y-2 rounded-xl border p-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="size-6 rounded-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 flex-1" />
            <Skeleton className="h-2 w-20" />
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function DraftsSkeleton() {
  return (
    <Shell>
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)_18rem] xl:grid-cols-[17rem_minmax(0,1fr)_20rem]">
        <div className="space-y-2">
          <Skeleton className="h-9 w-full" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    </Shell>
  );
}

export function BoardSkeleton() {
  return (
    <Shell>
      <Skeleton className="mb-3 h-8 w-48" />
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="w-60 shrink-0 space-y-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-24 w-full" />
            {i < 2 && <Skeleton className="h-24 w-full" />}
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="max-w-3xl space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-80" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}
