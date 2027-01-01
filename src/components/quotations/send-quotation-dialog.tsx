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
import { Label } from "@/components/ui/label";
import { RecipientInput } from "@/components/quotations/recipient-input";
import { sendQuotationAction, type SendResult } from "@/actions/send-quotation";
import {
  OFFICE_COPY,
  QUOTATION_MESSAGES,
  quotationMessage,
  WARRANTY_TYPES,
  type WarrantyType,
} from "@/lib/message-templates";
import { cleanRecipients, normalizeEmail, normalizePhone, splitEmails } from "@/lib/recipients";
import { cn } from "@/lib/utils";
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b px-4 py-3 pr-12 sm:px-6">
          <DialogTitle>Send Quotation {quotation.qtn_no}</DialogTitle>
          <DialogDescription>To {quotation.customer_snapshot.name}</DialogDescription>
        </DialogHeader>
        {/* Mounted per opening, so recipients always start from the current details. */}
        <SendForm quotation={quotation} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SendForm({
  quotation,
  onClose,
}: {
  quotation: Quotation;
  onClose: () => void;
}) {
  const router = useRouter();
  const client = quotation.customer_snapshot;
  const [warranty, setWarranty] = React.useState<WarrantyType | null>(null);
  const [useWhatsApp, setUseWhatsApp] = React.useState(true);
  const [useEmail, setUseEmail] = React.useState(true);
  const [phones, setPhones] = React.useState(
    () => cleanRecipients([client.contact_number, ...OFFICE_COPY.phones], normalizePhone).valid
  );
  const [emails, setEmails] = React.useState(
    () => cleanRecipients([...splitEmails(client.email), OFFICE_COPY.email], normalizeEmail).valid
  );
  const [phoneDraft, setPhoneDraft] = React.useState("");
  const [emailDraft, setEmailDraft] = React.useState("");
  const [failed, setFailed] = React.useState<SendResult[]>([]);
  const [sending, setSending] = React.useState(false);

  const hasClientPhone = Boolean(normalizePhone(client.contact_number ?? ""));
  const hasClientEmail = splitEmails(client.email).some(normalizeEmail);
  const total =
    (useWhatsApp ? phones.length + (normalizePhone(phoneDraft) ? 1 : 0) : 0) +
    (useEmail ? emails.length + (normalizeEmail(emailDraft) ? 1 : 0) : 0);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warranty) return;
    setSending(true);
    setFailed([]);
    try {
      const res = await sendQuotationAction({
        quotationId: quotation.id,
        warranty,
        phones: useWhatsApp ? [...phones, phoneDraft].filter((v) => v.trim()) : [],
        emails: useEmail ? [...emails, emailDraft].filter((v) => v.trim()) : [],
      });
      if (!res.ok || !res.data) {
        toast.error(!res.ok ? res.error : "Failed to send quotation");
        return;
      }

      const bad = res.data.results.filter((r) => !r.ok);
      const sentCount = res.data.results.length - bad.length;
      if (sentCount > 0) {
        toast.success(`Sent to ${sentCount} recipient${sentCount === 1 ? "" : "s"}`);
      }
      router.refresh();
      if (bad.length === 0) {
        onClose();
        return;
      }
      // Stay open with only the failed ones, so trying again repeats nothing.
      toast.error(`${bad.length} not sent`);
      const badPhones = bad.filter((r) => r.channel === "whatsapp").map((r) => r.recipient);
      const badEmails = bad.filter((r) => r.channel === "email").map((r) => r.recipient);
      setFailed(bad);
      setPhones(badPhones);
      setEmails(badEmails);
      setPhoneDraft("");
      setEmailDraft("");
      setUseWhatsApp(badPhones.length > 0);
      setUseEmail(badEmails.length > 0);
    } catch {
      toast.error("Couldn't confirm the result. Check the send history before trying again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSend} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Message *</legend>
          <div className="grid grid-cols-2 gap-2">
            {WARRANTY_TYPES.map((key) => (
              <label
                key={key}
                className={cn(
                  "cursor-pointer rounded-lg border p-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  warranty === key ? "border-ring bg-accent text-accent-foreground" : "hover:bg-muted"
                )}
              >
                <input
                  type="radio"
                  name="warranty"
                  value={key}
                  checked={warranty === key}
                  onChange={() => setWarranty(key)}
                  className="sr-only"
                />
                <span className="block text-sm font-medium">{QUOTATION_MESSAGES[key].label}</span>
                <span className="block text-xs text-muted-foreground">
                  {QUOTATION_MESSAGES[key].hint}
                </span>
              </label>
            ))}
          </div>
          {warranty && (
            <p className="max-h-36 overflow-y-auto whitespace-pre-line rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
              {quotationMessage(warranty, quotation.qtn_no)}
            </p>
          )}
        </fieldset>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="send-wa"
              checked={useWhatsApp}
              onCheckedChange={(v) => setUseWhatsApp(v === true)}
            />
            <Label htmlFor="send-wa">WhatsApp</Label>
          </div>
          {useWhatsApp && (
            <>
              <RecipientInput
                id="wa-recipients"
                label="Add WhatsApp number"
                placeholder="Add number"
                inputMode="tel"
                values={phones}
                onValuesChange={setPhones}
                draft={phoneDraft}
                onDraftChange={setPhoneDraft}
                normalize={normalizePhone}
              />
              {!hasClientPhone && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  This client has no valid number saved.
                </p>
              )}
            </>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="send-email"
              checked={useEmail}
              onCheckedChange={(v) => setUseEmail(v === true)}
            />
            <Label htmlFor="send-email">Email</Label>
          </div>
          {useEmail && (
            <>
              <RecipientInput
                id="email-recipients"
                label="Add email"
                placeholder="Add email"
                inputMode="email"
                values={emails}
                onValuesChange={setEmails}
                draft={emailDraft}
                onDraftChange={setEmailDraft}
                normalize={normalizeEmail}
              />
              {!hasClientEmail && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  This client has no valid email saved.
                </p>
              )}
            </>
          )}
        </div>

        {failed.length > 0 && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs">
            <p className="font-medium">Not sent:</p>
            <ul className="mt-1 space-y-0.5">
              {failed.map((f) => (
                <li key={`${f.channel}-${f.recipient}`}>
                  {f.recipient}: {f.error ?? "Failed"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <DialogFooter className="m-0 px-4 py-3 sm:px-6">
        <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
          Cancel
        </Button>
        <Button type="submit" disabled={sending || !warranty || total === 0}>
          {sending
            ? "Sending..."
            : !warranty
              ? "Choose a message"
              : failed.length > 0
                ? `Try again (${total})`
                : `Send to ${total}`}
        </Button>
      </DialogFooter>
    </form>
  );
}
