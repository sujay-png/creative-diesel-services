"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Printer,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SendQuotationDialog } from "@/components/quotations/send-quotation-dialog";
import { deleteQuotation } from "@/actions/quotations";
import { formatDateDisplay, formatINR } from "@/lib/format";
import type { Quotation, QuotationSend } from "@/lib/types";

interface QuotationDetailClientProps {
  quotation: Quotation;
  sends: QuotationSend[];
  openSendInitially?: boolean;
}

export function QuotationDetailClient({
  quotation,
  sends,
  openSendInitially = false,
}: QuotationDetailClientProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [sendOpen, setSendOpen] = React.useState(openSendInitially);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await deleteQuotation(quotation.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${quotation.qtn_no}`);
      router.push("/quotations");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  const pdfUrl = `/api/quotations/${quotation.id}/pdf`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/quotations">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-base font-bold">
                {quotation.qtn_no}
              </h2>
              <Badge
                variant={
                  quotation.status === "sent" ? "default" : "secondary"
                }
                className="capitalize"
              >
                {quotation.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {quotation.customer_snapshot.name} ·{" "}
              {formatDateDisplay(quotation.qtn_date)} ·{" "}
              {formatINR(quotation.grand_total)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setSendOpen(true)}>
            <Send className="mr-1.5 h-4 w-4" />
            Send Quotation
          </Button>
          <Button variant="outline" asChild>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </a>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/quotations/${quotation.id}/edit`}>
              <Pencil className="mr-1.5 h-4 w-4" />
              Edit
            </Link>
          </Button>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="mr-1.5 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {/* Embedded PDF Preview */}
      <Card>
        <CardContent className="p-0 overflow-hidden rounded-lg">
          <iframe
            src={pdfUrl}
            title={`Quotation ${quotation.qtn_no}`}
            className="h-[72vh] w-full border-0 bg-white"
          />
        </CardContent>
      </Card>

      {/* Send history */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Send History ({sends.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sends.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Not sent via WhatsApp or Email yet.
            </p>
          ) : (
            <div className="space-y-2">
              {sends.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-md border p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="uppercase">
                      {s.channel}
                    </Badge>
                    <span className="font-medium">{s.recipient}</span>
                    {s.error && (
                      <span className="text-destructive">{s.error}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Badge
                      variant={
                        s.status === "sent" ? "default" : "destructive"
                      }
                    >
                      {s.status}
                    </Badge>
                    <span>{formatDateDisplay(s.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <SendQuotationDialog
        quotation={quotation}
        open={sendOpen}
        onOpenChange={setSendOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete quotation ${quotation.qtn_no}?`}
        description="This cannot be undone. Quotation numbers are never reused."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
