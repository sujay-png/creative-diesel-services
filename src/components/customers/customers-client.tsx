"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, Eye, Pencil, Trash2, Users } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { CustomerViewDialog } from "@/components/customers/customer-view-dialog";
import { deleteCustomer } from "@/actions/customers";
import { formatDateDisplay } from "@/lib/format";
import { ListPagination } from "@/components/list-pagination";
import type { Customer } from "@/lib/types";

interface CustomersClientProps {
  customers: Customer[];
  totalCount: number;
  page: number;
  pageSize: number;
  query: string;
  typeFilter: string;
}

export function CustomersClient({
  customers,
  totalCount,
  page,
  pageSize,
  query,
  typeFilter,
}: CustomersClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = React.useState(query);
  const lastPushedQueryRef = React.useRef(query);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(
    null
  );
  const [viewingCustomerId, setViewingCustomerId] = React.useState<
    string | null
  >(null);
  const [deletingCustomer, setDeletingCustomer] =
    React.useState<Customer | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    if (query !== lastPushedQueryRef.current) {
      lastPushedQueryRef.current = query;
      setSearchInput(query);
    }
  }, [query]);

  // F3 (global shortcut) lands here with ?new=1: open the Add form, then drop the flag.
  React.useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setEditingCustomer(null);
    setFormOpen(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("new");
    const qs = params.toString();
    router.replace(qs ? `/customers?${qs}` : "/customers");
  }, [searchParams, router]);

  const updateParams = React.useCallback(
    (updates: Record<string, string | null>, replace = false) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page"); // new search/filter starts at page 1
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === "") params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      const url = qs ? `/customers?${qs}` : "/customers";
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    lastPushedQueryRef.current = trimmed;
    updateParams({ q: trimmed || null });
  };

  const handleDelete = async () => {
    if (!deletingCustomer) return;
    setDeleting(true);
    try {
      const res = await deleteCustomer(deletingCustomer.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Customer deleted");
      setDeletingCustomer(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 items-center gap-2 max-w-lg"
        >
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, engine serial no, or contact..."
              data-page-search
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
          <Select
            value={typeFilter}
            onValueChange={(val) =>
              updateParams({ type: val === "all" ? null : val })
            }
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="individual">Individual</SelectItem>
              <SelectItem value="company">Company</SelectItem>
            </SelectContent>
          </Select>
        </form>

        <Button
          onClick={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Customer
          <Kbd className="ml-2">F3</Kbd>
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <Users className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No customers found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add your first generator/engine customer to track service
                schedules and issue quotations.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Engine Serial No.</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Site Location</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Next Service</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium max-w-xs truncate">
                        {c.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {c.customer_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {c.engine_serial_no}
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.engine_model || "—"}
                      </TableCell>
                      <TableCell className="text-xs max-w-[160px] truncate">
                        {c.site_location || "—"}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {c.contact_number || c.contact_person || "—"}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateDisplay(c.next_service_date)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View"
                            aria-label="View customer"
                            onClick={() => setViewingCustomerId(c.id)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit"
                            aria-label="Edit customer"
                            onClick={() => {
                              setEditingCustomer(c);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete"
                            aria-label="Delete customer"
                            onClick={() => setDeletingCustomer(c)}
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
        shownCount={customers.length}
        itemLabel="customers"
      />

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editingCustomer}
        onSaved={() => router.refresh()}
      />

      <CustomerViewDialog
        customerId={viewingCustomerId}
        onOpenChange={(open) => !open && setViewingCustomerId(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onOpenChange={(open) => !open && setDeletingCustomer(null)}
        title={`Delete customer ${deletingCustomer?.name ?? ""}?`}
        description="This cannot be undone. All service logs for this customer will be removed; issued quotations keep their snapshot."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
