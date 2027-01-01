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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmailsInput } from "@/components/emails-input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  customerSchema,
  type CustomerFormValues,
} from "@/lib/validators/customer";
import { createCustomer, updateCustomer } from "@/actions/customers";
import type { Customer } from "@/lib/types";

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSaved?: () => void;
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: CustomerFormDialogProps) {
  const isEdit = Boolean(customer);
  const [submitting, setSubmitting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [pendingValues, setPendingValues] =
    React.useState<CustomerFormValues | null>(null);

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: "",
      customer_type: "individual",
      address: "",
      engine_serial_no: "",
      engine_model: "",
      site_location: "",
      contact_person: "",
      contact_number: "",
      email: "",
      gstin: "",
      commissioning_date: "",
      next_service_date: "",
    },
  });

  React.useEffect(() => {
    if (open) {
      form.reset({
        name: customer?.name ?? "",
        customer_type: customer?.customer_type ?? "individual",
        address: customer?.address ?? "",
        engine_serial_no: customer?.engine_serial_no ?? "",
        engine_model: customer?.engine_model ?? "",
        site_location: customer?.site_location ?? "",
        contact_person: customer?.contact_person ?? "",
        contact_number: customer?.contact_number ?? "",
        email: customer?.email ?? "",
        gstin: customer?.gstin ?? "",
        commissioning_date: customer?.commissioning_date ?? "",
        next_service_date: customer?.next_service_date ?? "",
      });
    }
  }, [open, customer, form]);

  const executeSave = async (values: CustomerFormValues) => {
    setSubmitting(true);
    try {
      const res =
        isEdit && customer
          ? await updateCustomer(customer.id, values)
          : await createCustomer(values);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(isEdit ? "Customer updated" : "Customer added");
      setConfirmOpen(false);
      onOpenChange(false);
      onSaved?.();
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = (values: CustomerFormValues) => {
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
        <DialogContent
          className="sm:max-w-3xl max-h-[90vh] overflow-y-auto p-6"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>
              {isEdit ? "Edit Customer" : "Add Customer"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pt-2">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Customer Name *</Label>
                <Input
                  id="name"
                  placeholder="Enter name"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Type</Label>
                <Controller
                  control={form.control}
                  name="customer_type"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="individual">Individual</SelectItem>
                        <SelectItem value="company">Company</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                rows={2}
                placeholder="Enter address"
                {...form.register("address")}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="engine_serial_no">Engine Serial No. *</Label>
                <Input
                  id="engine_serial_no"
                  placeholder="Enter engine no."
                  {...form.register("engine_serial_no")}
                />
                {form.formState.errors.engine_serial_no && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.engine_serial_no.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="engine_model">Engine Model</Label>
                <Input
                  id="engine_model"
                  placeholder="Enter model"
                  {...form.register("engine_model")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="site_location">Site Location</Label>
                <Input
                  id="site_location"
                  placeholder="Enter location"
                  {...form.register("site_location")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="contact_person">Contact Person</Label>
                <Input
                  id="contact_person"
                  {...form.register("contact_person")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contact_number">Contact Number</Label>
                <Input
                  id="contact_number"
                  placeholder="10-digit number"
                  {...form.register("contact_number")}
                />
                {form.formState.errors.contact_number && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.contact_number.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Email (one or more)</Label>
                <Controller
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <EmailsInput
                      id="email"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                    />
                  )}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="gstin">GSTIN</Label>
                <Input
                  id="gstin"
                  placeholder="15-character GSTIN"
                  className="uppercase"
                  {...form.register("gstin")}
                />
                {form.formState.errors.gstin && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.gstin.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="commissioning_date">Commissioning Date</Label>
                <Input
                  id="commissioning_date"
                  type="date"
                  {...form.register("commissioning_date")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="next_service_date">Next Service Date</Label>
                <Input
                  id="next_service_date"
                  type="date"
                  {...form.register("next_service_date")}
                />
                {form.formState.errors.next_service_date && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.next_service_date.message}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="pt-2">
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
                  : "Add Customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Save changes to ${customer?.name ?? "customer"}?`}
        description="Already issued quotations keep their original customer snapshot."
        confirmLabel="Save"
        loading={submitting}
        onConfirm={() => {
          if (pendingValues) return executeSave(pendingValues);
        }}
      />
    </>
  );
}
