"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getCustomerDetails } from "@/actions/customers";
import { formatDateDisplay, formatINR } from "@/lib/format";
import type { Customer, Quotation, ServiceLog } from "@/lib/types";

interface CustomerViewDialogProps {
  customerId: string | null;
  onOpenChange: (open: boolean) => void;
}

export function CustomerViewDialog({
  customerId,
  onOpenChange,
}: CustomerViewDialogProps) {
  const [loading, setLoading] = React.useState(false);
  const [customer, setCustomer] = React.useState<Customer | null>(null);
  const [serviceLogs, setServiceLogs] = React.useState<ServiceLog[]>([]);
  const [quotations, setQuotations] = React.useState<
    Pick<
      Quotation,
      "id" | "qtn_no" | "qtn_date" | "service_type" | "grand_total" | "status"
    >[]
  >([]);

  React.useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    setLoading(true);
    getCustomerDetails(customerId)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || !res.data) {
          toast.error(!res.ok ? res.error : "Failed to load customer");
          onOpenChange(false);
          return;
        }
        setCustomer(res.data.customer);
        setServiceLogs(res.data.serviceLogs);
        setQuotations(res.data.quotations);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customerId, onOpenChange]);

  return (
    <Dialog
      open={Boolean(customerId)}
      onOpenChange={(open) => !open && onOpenChange(false)}
    >
      <DialogContent
        className="sm:max-w-2xl max-h-[90vh] overflow-y-auto"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {loading ? "Loading..." : customer?.name ?? "Customer"}
            {customer && (
              <Badge variant="outline" className="capitalize">
                {customer.customer_type}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : customer ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-md border p-3">
              <div>
                <span className="text-xs text-muted-foreground">
                  Engine Serial No.
                </span>
                <p className="font-mono font-medium">
                  {customer.engine_serial_no}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Engine Model
                </span>
                <p>{customer.engine_model || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Site Location
                </span>
                <p>{customer.site_location || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">GSTIN</span>
                <p className="font-mono">{customer.gstin || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Contact Person
                </span>
                <p>{customer.contact_person || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Contact Number / Email
                </span>
                <p className="break-words">
                  {customer.contact_number || "—"}
                  {customer.email ? ` · ${customer.email}` : ""}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Commissioning Date
                </span>
                <p>{formatDateDisplay(customer.commissioning_date)}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Next Service Date
                </span>
                <p className="font-medium">
                  {formatDateDisplay(customer.next_service_date)}
                </p>
              </div>
              {customer.address && (
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground">Address</span>
                  <p className="whitespace-pre-line">{customer.address}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button size="sm" asChild>
                <Link
                  href={`/quotations/new?engine=${encodeURIComponent(
                    customer.engine_serial_no
                  )}`}
                >
                  Create Quotation
                </Link>
              </Button>
            </div>

            <Separator />

            <div>
              <h3 className="font-medium mb-2">
                Service History ({serviceLogs.length})
              </h3>
              {serviceLogs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No service logs recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {serviceLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-md border p-2.5 text-xs"
                    >
                      <div>
                        <span className="font-medium">
                          {formatDateDisplay(log.service_date)}
                        </span>{" "}
                        · {log.service_type || "Service"}
                        {log.notes && (
                          <p className="text-muted-foreground mt-0.5">
                            {log.notes}
                          </p>
                        )}
                      </div>
                      <span className="text-muted-foreground shrink-0">
                        Next: {formatDateDisplay(log.next_service_date)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            <div>
              <h3 className="font-medium mb-2">
                Quotations ({quotations.length})
              </h3>
              {quotations.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No quotations issued yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {quotations.map((q) => (
                    <Link
                      key={q.id}
                      href={`/quotations/${q.id}`}
                      className="flex items-center justify-between rounded-md border p-2.5 text-xs hover:bg-accent transition-colors"
                    >
                      <div>
                        <span className="font-mono font-medium">
                          {q.qtn_no}
                        </span>{" "}
                        · {formatDateDisplay(q.qtn_date)} · {q.service_type}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {formatINR(q.grand_total)}
                        </span>
                        <Badge variant="outline" className="capitalize">
                          {q.status}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
