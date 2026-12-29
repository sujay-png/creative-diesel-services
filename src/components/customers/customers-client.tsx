"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Eye, Pencil, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { SearchInput } from "@/components/search-input";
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
import { deleteCustomer } from "@/actions/customers";
import { formatDateDisplay } from "@/lib/format";
import { ListPagination } from "@/components/list-pagination";
import { matchCustomers } from "@/lib/customer-match";
import { useLiveSearch } from "@/lib/use-live-search";
import type { Customer } from "@/lib/types";

// Loaded only when first opened, to keep the page itself light.
const CustomerFormDialog = dynamic(() =>
  import("@/components/customers/customer-form-dialog").then((m) => m.CustomerFormDialog)
);
const CustomerViewDialog = dynamic(() =>
  import("@/components/customers/customer-view-dialog").then((m) => m.CustomerViewDialog)
);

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
  const [pending, startTransition] = React.useTransition();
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
      startTransition(() => {
        if (replace) router.replace(url);
        else router.push(url);
      });
    },
    [searchParams, router]
  );

  // When every customer is already on the page, filter right here with no
  // server trip. Longer lists search the database (all pages) as you type.
  const hasAll = !query && typeFilter === "all" && totalCount <= customers.length;
  const [searchInput, setSearchInput] = useLiveSearch(
    query,
    (q) => updateParams({ q: q || null }, true),
    { enabled: !hasAll }
  );
  const shown = React.useMemo(
    () => (hasAll ? matchCustomers(customers, searchInput) : customers),
    [hasAll, customers, searchInput]
  );
  const isSearching = searchInput.trim() !== "" || typeFilter !== "all";

  const closeView = React.useCallback((open: boolean) => {
    if (!open) setViewingCustomerId(null);
  }, []);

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
        <div className="flex flex-1 items-center gap-2 max-w-lg">
          <SearchInput
            className="flex-1"
            placeholder="Search name, engine serial no, or contact..."
            value={searchInput}
            onValueChange={setSearchInput}
            pending={pending}
          />
          <Select
            value={typeFilter}
            onValueChange={(val) =>
              updateParams({
                type: val === "all" ? null : val,
                q: searchInput.trim() || null,
              })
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
        </div>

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
          {shown.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <Users className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No customers found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {isSearching
                  ? "Nothing matches your search. Clear it to see all customers."
                  : "Add your first generator/engine customer to track service schedules and issue quotations."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="stack-table">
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
                  {shown.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell data-title className="font-medium max-w-xs truncate">
                        {c.name}
                      </TableCell>
                      <TableCell data-label="Type">
                        <Badge variant="outline" className="capitalize">
                          {c.customer_type}
                        </Badge>
                      </TableCell>
                      <TableCell data-label="Engine Serial No." className="font-mono text-xs whitespace-nowrap">
                        {c.engine_serial_no}
                      </TableCell>
                      <TableCell data-label="Model" className="text-xs">
                        {c.engine_model || "—"}
                      </TableCell>
                      <TableCell data-label="Site Location" className="text-xs max-w-[160px] truncate">
                        {c.site_location || "—"}
                      </TableCell>
                      <TableCell data-label="Contact" className="text-xs whitespace-nowrap">
                        {c.contact_number || c.contact_person || "—"}
                      </TableCell>
                      <TableCell data-label="Next Service" className="text-xs whitespace-nowrap">
                        {formatDateDisplay(c.next_service_date)}
                      </TableCell>
                      <TableCell data-actions className="text-right whitespace-nowrap">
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

      {formOpen && (
        <CustomerFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          customer={editingCustomer}
          onSaved={() => router.refresh()}
        />
      )}

      {viewingCustomerId && (
        <CustomerViewDialog
          customerId={viewingCustomerId}
          onOpenChange={closeView}
        />
      )}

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
