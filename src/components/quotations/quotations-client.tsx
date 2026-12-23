"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Printer,
  Send,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { deleteQuotation } from "@/actions/quotations";
import { formatDateDisplay, formatINR } from "@/lib/format";
import type { QuotationListItem } from "@/lib/types";
import { ListPagination } from "@/components/list-pagination";

interface QuotationsClientProps {
  quotations: QuotationListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  query: string;
  dateFrom: string;
  dateTo: string;
}

export function QuotationsClient({
  quotations,
  totalCount,
  page,
  pageSize,
  query,
  dateFrom,
  dateTo,
}: QuotationsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = React.useState(query);
  const lastPushedQueryRef = React.useRef(query);
  const [fromInput, setFromInput] = React.useState(dateFrom);
  const [toInput, setToInput] = React.useState(dateTo);
  const [deletingQtn, setDeletingQtn] = React.useState<QuotationListItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    if (query !== lastPushedQueryRef.current) {
      lastPushedQueryRef.current = query;
      setSearchInput(query);
    }
  }, [query]);

  const updateParams = React.useCallback(
    (updates: Record<string, string | null>, replace = false) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page"); // new search/filter starts at page 1
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === "") params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      const url = qs ? `/quotations?${qs}` : "/quotations";
      if (replace) router.replace(url);
      else router.push(url);
    },
    [searchParams, router]
  );

  React.useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === lastPushedQueryRef.current) return;
    const t = setTimeout(() => {
      lastPushedQueryRef.current = trimmed;
      updateParams({ q: trimmed || null }, true);
    }, 200);
    return () => clearTimeout(t);
  }, [searchInput, updateParams]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    lastPushedQueryRef.current = trimmed;
    updateParams({
      q: trimmed || null,
      from: fromInput || null,
      to: toInput || null,
    });
  };

  const handleDelete = async () => {
    if (!deletingQtn) return;
    setDeleting(true);
    try {
      const res = await deleteQuotation(deletingQtn.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${deletingQtn.qtn_no}`);
      setDeletingQtn(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={handleFilterSubmit}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search QTN no, customer, engine..."
              data-page-search
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8"
            />
          </div>
          <Input
            type="date"
            value={fromInput}
            onChange={(e) => setFromInput(e.target.value)}
            className="w-36"
          />
          <Input
            type="date"
            value={toInput}
            onChange={(e) => setToInput(e.target.value)}
            className="w-36"
          />
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {(query || dateFrom || dateTo) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                lastPushedQueryRef.current = "";
                setSearchInput("");
                setFromInput("");
                setToInput("");
                router.push("/quotations");
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <Button asChild>
          <Link href="/quotations/new">
            <Plus className="mr-2 h-4 w-4" />
            New Quotation
            <Kbd className="ml-2">F2</Kbd>
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {quotations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <FileText className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No quotations found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first GST quotation to generate a PDF and send it to
                customers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>QTN No.</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Engine No.</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead className="text-right">Grand Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotations.map((q) => (
                    <TableRow key={q.id}>
                      <TableCell className="font-mono text-xs font-medium whitespace-nowrap">
                        <Link
                          href={`/quotations/${q.id}`}
                          className="hover:underline"
                        >
                          {q.qtn_no}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateDisplay(q.qtn_date)}
                      </TableCell>
                      <TableCell className="max-w-xs truncate font-medium">
                        {q.customer_snapshot?.name ?? "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {q.customer_snapshot?.engine_serial_no ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs">{q.service_type}</TableCell>
                      <TableCell className="text-right font-mono text-xs font-medium whitespace-nowrap">
                        {formatINR(q.grand_total)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            q.status === "sent" ? "default" : "secondary"
                          }
                          className="capitalize"
                        >
                          {q.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon" asChild>
                            <Link href={`/quotations/${q.id}`} title="View">
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" asChild>
                            <Link
                              href={`/quotations/${q.id}/edit`}
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" asChild>
                            {/* Opens the quotation and its print dialog */}
                            <Link href={`/quotations/${q.id}?print=1`} title="Print">
                              <Printer className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" asChild>
                            <Link
                              href={`/quotations/${q.id}?send=1`}
                              title="Send"
                            >
                              <Send className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete"
                            onClick={() => setDeletingQtn(q)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ListPagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        shownCount={quotations.length}
        itemLabel="quotations"
      />

      <ConfirmDialog
        open={Boolean(deletingQtn)}
        onOpenChange={(open) => !open && setDeletingQtn(null)}
        title={`Delete quotation ${deletingQtn?.qtn_no ?? ""}?`}
        description="This cannot be undone. Quotation numbers are never reused."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
