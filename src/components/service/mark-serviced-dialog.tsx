"use client";

import * as React from "react";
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
import { markAsServiced } from "@/actions/service";
import { addMonthsIST, todayIST } from "@/lib/fy";
import type { Customer, ServiceType } from "@/lib/types";

interface MarkServicedDialogProps {
  customer: Customer | null;
  serviceTypes: ServiceType[];
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function MarkServicedDialog({
  customer,
  serviceTypes,
  onOpenChange,
  onSaved,
}: MarkServicedDialogProps) {
  const [serviceDate, setServiceDate] = React.useState(todayIST());
  const [serviceType, setServiceType] = React.useState("OIL SERVICE");
  const [notes, setNotes] = React.useState("");
  const [nextServiceDate, setNextServiceDate] = React.useState(
    addMonthsIST(todayIST(), 6)
  );
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (customer) {
      const today = todayIST();
      setServiceDate(today);
      setServiceType(serviceTypes[0]?.name ?? "OIL SERVICE");
      setNotes("");
      setNextServiceDate(addMonthsIST(today, 6));
    }
  }, [customer, serviceTypes]);

  const handleServiceDateChange = (val: string) => {
    setServiceDate(val);
    if (val) {
      setNextServiceDate(addMonthsIST(val, 6));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    setSubmitting(true);
    try {
      const res = await markAsServiced({
        customer_id: customer.id,
        service_date: serviceDate,
        service_type: serviceType,
        notes: notes || null,
        next_service_date: nextServiceDate,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Marked ${customer.name} as serviced`);
      onOpenChange(false);
      onSaved?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(customer)}
      onOpenChange={(open) => !open && onOpenChange(false)}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark as Serviced</DialogTitle>
        </DialogHeader>
        {customer && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-md bg-muted/50 p-2.5 text-xs">
              <p className="font-medium">{customer.name}</p>
              <p className="font-mono text-muted-foreground">
                Engine: {customer.engine_serial_no}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="service_date">Service Date *</Label>
                <Input
                  id="service_date"
                  type="date"
                  required
                  value={serviceDate}
                  onChange={(e) => handleServiceDateChange(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Service Type *</Label>
                <Select value={serviceType} onValueChange={setServiceType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceTypes.map((st) => (
                      <SelectItem key={st.id} value={st.name}>
                        {st.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="next_service_date">
                New Next Service Date * (default +6 months)
              </Label>
              <Input
                id="next_service_date"
                type="date"
                required
                value={nextServiceDate}
                onChange={(e) => setNextServiceDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="Parts replaced, oil quantity, observations..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
                {submitting ? "Saving..." : "Save Service Log"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
