"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendQuotationAction } from "@/actions/send-quotation";
import type { Quotation } from "@/lib/types";

interface SendQuotationDialogProps {
  quotation: Quotation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SendQuotationDialog({
  quotation,
  open,
  onOpenChange,
}: SendQuotationDialogProps) {
  const router = useRouter();
  const [sendWhatsApp, setSendWhatsApp] = React.useState(
    Boolean(quotation.customer_snapshot.contact_number)
  );
  const [whatsappPhone, setWhatsappPhone] = React.useState(
    quotation.customer_snapshot.contact_number ?? ""
  );
  const [sendEmail, setSendEmail] = React.useState(
    Boolean(quotation.customer_snapshot.email)
  );
  const [emailAddress, setEmailAddress] = React.useState(
    quotation.customer_snapshot.email ?? ""
  );
  const [sending, setSending] = React.useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await sendQuotationAction({
        quotationId: quotation.id,
        sendWhatsApp,
        whatsappPhone,
        sendEmail,
        emailAddress,
      });

      if (!res.ok || !res.data) {
        toast.error(!res.ok ? res.error : "Failed to send quotation");
        return;
      }

      for (const ch of res.data.results) {
        if (ch.ok) {
          toast.success(
            `${ch.channel === "whatsapp" ? "WhatsApp" : "Email"} sent`
          );
        } else {
          toast.error(
            `${ch.channel === "whatsapp" ? "WhatsApp" : "Email"}: ${
              ch.error ?? "Failed"
            }`
          );
        }
      }

      onOpenChange(false);
      router.refresh();
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send Quotation {quotation.qtn_no}</DialogTitle>
          <DialogDescription>
            Confirm recipient details for {quotation.customer_snapshot.name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend} className="space-y-4">
          <div className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="send-wa"
                checked={sendWhatsApp}
                onCheckedChange={(v) => setSendWhatsApp(Boolean(v))}
              />
              <Label htmlFor="send-wa" className="font-medium">
                Send via WhatsApp (PDF Document Template)
              </Label>
            </div>
            <Input
              placeholder="+919xxxxxxxxx"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              disabled={!sendWhatsApp}
            />
          </div>

          <div className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="send-email"
                checked={sendEmail}
                onCheckedChange={(v) => setSendEmail(Boolean(v))}
              />
              <Label htmlFor="send-email" className="font-medium">
                Send via Email (PDF Attachment)
              </Label>
            </div>
            <Input
              type="email"
              placeholder="customer@example.com"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              disabled={!sendEmail}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={sending || (!sendWhatsApp && !sendEmail)}
            >
              {sending ? "Sending..." : "Confirm & Send"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
