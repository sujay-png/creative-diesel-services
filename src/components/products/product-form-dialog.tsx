"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  productSchema,
  type ProductFormValues,
} from "@/lib/validators/product";
import { createProduct, updateProduct } from "@/actions/products";
import type { Product } from "@/lib/types";

const STANDARD_GST_RATES = [0, 5, 12, 18, 28, 40];

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSaved?: () => void;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  onSaved,
}: ProductFormDialogProps) {
  const isEdit = Boolean(product);
  const [submitting, setSubmitting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [pendingValues, setPendingValues] =
    React.useState<ProductFormValues | null>(null);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      material_no: "",
      description: "",
      hsn: "",
      gst_rate: 18,
      rate: 0,
      rate_includes_gst: true,
      unit: "NOS",
      brand: "",
      category: "",
      is_active: true,
    },
  });

  const gstRate = form.watch("gst_rate");
  const isCustomGst = !STANDARD_GST_RATES.includes(gstRate);

  React.useEffect(() => {
    if (open) {
      form.reset({
        material_no: product?.material_no ?? "",
        description: product?.description ?? "",
        hsn: product?.hsn ?? "",
        gst_rate: product ? Number(product.gst_rate) : 18,
        rate: product ? Number(product.rate) : 0,
        rate_includes_gst: product?.rate_includes_gst ?? true,
        unit: product?.unit ?? "NOS",
        brand: product?.brand ?? "",
        category: product?.category ?? "",
        is_active: product?.is_active ?? true,
      });
    }
  }, [open, product, form]);

  const executeSave = async (values: ProductFormValues) => {
    setSubmitting(true);
    try {
      const res =
        isEdit && product
          ? await updateProduct(product.id, values)
          : await createProduct(values);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(isEdit ? "Product updated" : "Product created");
      setConfirmOpen(false);
      onOpenChange(false);
      onSaved?.();
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = (values: ProductFormValues) => {
    if (isEdit) {
      setPendingValues(values);
      setConfirmOpen(true);
    } else {
      void executeSave(values);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="material_no">Material No *</Label>
                <Input
                  id="material_no"
                  placeholder="Enter material no."
                  {...form.register("material_no")}
                />
                {form.formState.errors.material_no && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.material_no.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hsn">HSN Code</Label>
                <Input
                  id="hsn"
                  placeholder="Enter HSN"
                  {...form.register("hsn")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description *</Label>
              <Input
                id="description"
                placeholder="Enter description"
                {...form.register("description")}
              />
              {form.formState.errors.description && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>GST % *</Label>
                <Select
                  value={isCustomGst ? "custom" : String(gstRate)}
                  onValueChange={(val) => {
                    if (val !== "custom") {
                      form.setValue("gst_rate", Number(val), {
                        shouldValidate: true,
                      });
                    } else if (!isCustomGst) {
                      form.setValue("gst_rate", 14, { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STANDARD_GST_RATES.map((r) => (
                      <SelectItem key={r} value={String(r)}>
                        {r}%
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
                {isCustomGst && (
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={gstRate}
                    onChange={(e) =>
                      form.setValue(
                        "gst_rate",
                        e.target.value === "" ? 0 : Number(e.target.value),
                        { shouldValidate: true }
                      )
                    }
                    className="mt-1.5"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rate">Rate (₹) *</Label>
                <Controller
                  control={form.control}
                  name="rate"
                  render={({ field }) => (
                    <Input
                      id="rate"
                      type="number"
                      step="0.01"
                      min="0"
                      value={field.value}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value === "" ? 0 : Number(e.target.value)
                        )
                      }
                    />
                  )}
                />
                {form.formState.errors.rate && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.rate.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="unit">Unit</Label>
                <Input id="unit" placeholder="Blank = NOS" {...form.register("unit")} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="brand">Brand</Label>
                <Input id="brand" {...form.register("brand")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category">Category</Label>
                <Input id="category" {...form.register("category")} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <Controller
                  control={form.control}
                  name="rate_includes_gst"
                  render={({ field }) => (
                    <Switch
                      id="rate_includes_gst"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <Label htmlFor="rate_includes_gst" className="cursor-pointer">
                  Rate includes GST
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Controller
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <Switch
                      id="is_active"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <Label htmlFor="is_active" className="cursor-pointer">
                  Active
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : isEdit
                  ? "Save Changes"
                  : "Add Product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Save changes to ${product?.material_no ?? "product"}?`}
        description="This will update the product in the catalogue. Existing quotations keep their own snapshot."
        confirmLabel="Save"
        loading={submitting}
        onConfirm={() => {
          if (pendingValues) return executeSave(pendingValues);
        }}
      />
    </>
  );
}
