"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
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
import { Kbd } from "@/components/ui/kbd";
import { deleteQuotation } from "@/actions/quotations";
import { formatDateDisplay, formatINR } from "@/lib/format";
import type { Quotation, QuotationSend } from "@/lib/types";

interface QuotationDetailClientProps {
  quotation: Quotation;
  sends: QuotationSend[];
  openSendInitially?: boolean;
  /** Open the print dialog as soon as the PDF has loaded (list page's Print icon). */
  printInitially?: boolean;
}

export function QuotationDetailClient({
  quotation,
  sends,
  openSendInitially = false,
  printInitially = false,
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

  // Print the PDF shown in the preview (same origin, so its viewer's print
  // dialog can be opened directly). Waits for the PDF if it is still loading;
  // falls back to opening the PDF in a new tab if the browser blocks it.
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const pdfLoaded = React.useRef(false);
  const printPending = React.useRef(printInitially);

  const printNow = React.useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    try {
      if (!win) throw new Error("no preview");
      win.focus();
      win.print();
    } catch {
      window.open(pdfUrl, "_blank", "noopener");
    }
  }, [pdfUrl]);

  // Phones can't show a PDF inside a page, so the preview is hidden there.
  const previewHidden = () => iframeRef.current?.offsetParent === null;

  const printPdf = React.useCallback(() => {
    if (previewHidden()) {
      window.open(pdfUrl, "_blank", "noopener");
    } else if (pdfLoaded.current) {
      printNow();
    } else {
      printPending.current = true;
      toast.info("Preparing PDF for printing...");
    }
  }, [pdfUrl, printNow]);

  const handlePdfLoad = () => {
    pdfLoaded.current = true;
    if (printPending.current && !previewHidden()) {
      printPending.current = false;
      // Give the PDF viewer a moment to render before opening the dialog.
      setTimeout(printNow, 400);
    }
  };

  // Ctrl+P print our PDF (not the dashboard page), Ctrl+Shift+S send, Ctrl+Shift+E edit.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "p" && !e.shiftKey) {
        e.preventDefault();
        printPdf();
      } else if (key === "s" && e.shiftKey) {
        e.preventDefault();
        setSendOpen(true);
      } else if (key === "e" && e.shiftKey) {
        e.preventDefault();
        router.push(`/quotations/${quotation.id}/edit`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [printPdf, quotation.id, router]);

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
            <Kbd className="ml-2">Ctrl+Shift+S</Kbd>
          </Button>
          <Button variant="outline" onClick={printPdf}>
            <Printer className="mr-1.5 h-4 w-4" />
            Print
            <Kbd className="ml-2">Ctrl+P</Kbd>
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
      <Button variant="outline" className="h-11 w-full md:hidden" asChild>
        <a href={pdfUrl} target="_blank" rel="noopener">
          <FileText className="mr-2 h-4 w-4" />
          Open PDF
        </a>
      </Button>
      <Card className="hidden md:flex">
        <CardContent className="p-0 overflow-hidden rounded-lg">
          <iframe
            ref={iframeRef}
            onLoad={handlePdfLoad}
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
