"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Prev / Next pager driven by the `page` URL param (keeps search & filters). */
export function ListPagination({
  page,
  pageSize,
  totalCount,
  shownCount,
  itemLabel,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  shownCount: number;
  itemLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalCount <= pageSize && page === 1) return null;

  const go = (p: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (p <= 1) params.delete("page");
    else params.set("page", String(p));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const first = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.max(first, first + shownCount - 1);
  return (
    <div className="flex flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
      <span>
        {first}–{last} of {totalCount}{" "}
        {itemLabel} · Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go(page - 1)}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Prev
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => go(page + 1)}
        >
          Next <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
