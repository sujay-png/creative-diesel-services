import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Varied widths so rows read as real data, not a block of identical bars.
const CELL_WIDTHS = ["w-28", "w-16", "w-24", "w-20", "w-24", "w-20", "w-16"];

/** Toolbar + table shaped like the list pages, shown while their data loads. */
export function ListPageSkeleton({
  rows = 8,
  columns = 7,
  chips = false,
}: {
  rows?: number;
  columns?: number;
  chips?: boolean;
}) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {chips && (
        <div className="flex flex-wrap gap-2">
          {["w-16", "w-24", "w-28", "w-28", "w-24"].map((w, i) => (
            <Skeleton key={i} className={`h-8 rounded-full ${w}`} />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 gap-2 sm:max-w-lg">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="hidden h-9 w-32 sm:block" />
        </div>
        <Skeleton className="h-9 w-40" />
      </div>

      <Card className="overflow-hidden py-0">
        <CardContent className="p-0">
          {/* header row */}
          <div className="flex items-center gap-6 border-b bg-muted/60 px-4 py-3">
            {Array.from({ length: columns }).map((_, c) => (
              <Skeleton key={c} className="h-3 w-16 shrink-0" />
            ))}
          </div>
          {Array.from({ length: rows }).map((_, r) => (
            <div
              key={r}
              className="flex items-center gap-6 border-b px-4 py-3.5 last:border-b-0"
              style={{ opacity: 1 - r * 0.07 }}
            >
              {Array.from({ length: columns }).map((_, c) => (
                <Skeleton
                  key={c}
                  className={`h-4 shrink-0 ${CELL_WIDTHS[(c + r) % CELL_WIDTHS.length]}`}
                />
              ))}
              <div className="ml-auto flex shrink-0 gap-2">
                <Skeleton className="h-7 w-7" />
                <Skeleton className="h-7 w-7" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function FieldSkeleton() {
  return (
    <div className="space-y-1.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

/** Quotation create/edit form: letterhead, two detail cards, items table. */
export function FormPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Card>
        <CardContent className="flex flex-col items-center gap-2 pt-6">
          <Skeleton className="h-5 w-72 max-w-full" />
          <Skeleton className="h-3 w-96 max-w-full" />
          <Skeleton className="h-3 w-60 max-w-full" />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1].map((k) => (
          <Card key={k}>
            <CardHeader>
              <Skeleton className="h-4 w-36" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
              <FieldSkeleton />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FieldSkeleton />
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-28" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[0, 1, 2].map((r) => (
            <div key={r} className="flex gap-3">
              <Skeleton className="h-8 w-8 shrink-0" />
              <Skeleton className="h-8 w-40 shrink-0" />
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 w-20 shrink-0" />
              <Skeleton className="h-8 w-24 shrink-0" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/** Quotation details: title + action buttons, then the PDF preview frame. */
export function DetailPageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-20" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      <Card className="overflow-hidden py-0">
        <Skeleton className="aspect-[1.414/1] w-full rounded-none" />
      </Card>
    </div>
  );
}
