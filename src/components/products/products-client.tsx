"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Power,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { SearchInput } from "@/components/search-input";
import { useLiveSearch } from "@/lib/use-live-search";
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
import { deleteProduct, toggleProductActive } from "@/actions/products";
import { formatINR } from "@/lib/format";
import type { Product } from "@/lib/types";

// Loaded only when first opened, to keep the page itself light.
const ProductFormDialog = dynamic(() =>
  import("@/components/products/product-form-dialog").then((m) => m.ProductFormDialog)
);

interface ProductsClientProps {
  products: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  query: string;
  activeFilter: string;
}

export function ProductsClient({
  products,
  totalCount,
  page,
  pageSize,
  query,
  activeFilter,
}: ProductsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = React.useTransition();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(
    null
  );
  const [deletingProduct, setDeletingProduct] = React.useState<Product | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  // F4 (global shortcut) lands here with ?new=1: open the Add form, then drop the flag.
  React.useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setEditingProduct(null);
    setFormOpen(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("new");
    const qs = params.toString();
    router.replace(qs ? `/products?${qs}` : "/products");
  }, [searchParams, router]);

  const updateParams = React.useCallback(
    (updates: Record<string, string | null>, replace = false) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === "") params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      const url = qs ? `/products?${qs}` : "/products";
      startTransition(() => {
        if (replace) router.replace(url);
        else router.push(url);
      });
    },
    [searchParams, router]
  );

  const [searchInput, setSearchInput] = useLiveSearch(query, (q) =>
    updateParams({ q: q || null, page: "1" }, true)
  );

  const handleToggleActive = async (product: Product) => {
    const res = await toggleProductActive(product.id, !product.is_active);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      product.is_active ? "Product deactivated" : "Product activated"
    );
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    try {
      const res = await deleteProduct(deletingProduct.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Product deleted");
      setDeletingProduct(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <SearchInput
            className="flex-1"
            placeholder="Search material no or description..."
            value={searchInput}
            onValueChange={setSearchInput}
            pending={pending}
          />
          <Select
            value={activeFilter}
            onValueChange={(val) =>
              updateParams({ active: val === "all" ? null : val, page: "1" })
            }
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Product
            <Kbd className="ml-2">F4</Kbd>
          </Button>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <PackageOpen className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No products found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add products manually or import a CSV catalogue.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="stack-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Material No</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>HSN</TableHead>
                    <TableHead className="text-right">GST %</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead>Incl. GST?</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell data-label="Material No" className="font-mono text-xs font-medium whitespace-nowrap">
                        {p.material_no}
                      </TableCell>
                      <TableCell data-title className="max-w-xs truncate">
                        {p.description}
                      </TableCell>
                      <TableCell data-label="HSN" className="font-mono text-xs">
                        {p.hsn || "—"}
                      </TableCell>
                      <TableCell data-label="GST %" className="text-right">
                        {Number(p.gst_rate)}%
                      </TableCell>
                      <TableCell data-label="Rate" className="text-right whitespace-nowrap">
                        {formatINR(p.rate)}
                      </TableCell>
                      <TableCell data-label="Incl. GST?">
                        <Badge variant="outline">
                          {p.rate_includes_gst ? "Yes" : "No"}
                        </Badge>
                      </TableCell>
                      <TableCell data-label="Unit">{p.unit || "NOS"}</TableCell>
                      <TableCell data-label="Status">
                        <Badge
                          variant={p.is_active ? "default" : "secondary"}
                        >
                          {p.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell data-actions className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title={p.is_active ? "Deactivate" : "Activate"}
                            aria-label={p.is_active ? "Deactivate" : "Activate"}
                            onClick={() => handleToggleActive(p)}
                          >
                            <Power className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit"
                            aria-label="Edit"
                            onClick={() => {
                              setEditingProduct(p);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete"
                            aria-label="Delete"
                            onClick={() => setDeletingProduct(p)}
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

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {products.length} of {totalCount} products (Page {page} of{" "}
          {totalPages})
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParams({ page: String(page - 1) })}
          >
            <ChevronLeft className="h-4 w-4 mr-1" /> Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) })}
          >
            Next <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>

      {formOpen && (
        <ProductFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          product={editingProduct}
          onSaved={() => router.refresh()}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => !open && setDeletingProduct(null)}
        title={`Delete product ${deletingProduct?.material_no ?? ""}?`}
        description="This cannot be undone. Existing quotations will keep their item snapshot, or you can deactivate the product instead."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
