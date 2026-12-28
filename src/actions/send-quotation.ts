"use server";

import React from "react";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { QuotationPdf } from "@/components/pdf/QuotationPdf";
import {
  getQuotationPdfSignedUrl,
  getSignatureDataUri,
  uploadQuotationPdf,
} from "@/lib/storage";
import { sanitizeQtnFilename } from "@/lib/storage-paths";
import { sendWhatsAppQuotation } from "@/lib/whatsapp";
import { sendQuotationEmail } from "@/lib/email";
import type { WarrantyType } from "@/lib/message-templates";
import {
  MAX_RECIPIENTS,
  cleanRecipients,
  normalizeEmail,
  normalizePhone,
} from "@/lib/recipients";
import { getOrCreateCompanySettings } from "@/lib/company-settings";
import type {
  ActionResult,
  CompanySettings,
  Quotation,
  QuotationItem,
} from "@/lib/types";

const sendQuotationSchema = z.object({
  quotationId: z.string().uuid(),
  warranty: z.enum(["under_warranty", "out_of_warranty"], {
    error: "Choose under warranty or out of warranty",
  }),
  phones: z.array(z.string()).max(MAX_RECIPIENTS, `At most ${MAX_RECIPIENTS} numbers`),
  emails: z.array(z.string()).max(MAX_RECIPIENTS, `At most ${MAX_RECIPIENTS} emails`),
});

export interface SendQuotationInput {
  quotationId: string;
  warranty: WarrantyType;
  /** Empty means: don't send on this channel. */
  phones: string[];
  emails: string[];
}

export interface SendResult {
  channel: "whatsapp" | "email";
  recipient: string;
  ok: boolean;
  error?: string;
}

export async function sendQuotationAction(
  input: SendQuotationInput
): Promise<ActionResult<{ results: SendResult[] }>> {
  const parsed = sendQuotationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid details" };
  }
  const { quotationId, warranty } = parsed.data;
  const phones = cleanRecipients(parsed.data.phones, normalizePhone);
  const emails = cleanRecipients(parsed.data.emails, normalizeEmail);
  const invalid = [...phones.invalid, ...emails.invalid];
  if (invalid.length > 0) {
    return { ok: false, error: `Please check: ${invalid.join(", ")}` };
  }
  if (phones.valid.length + emails.valid.length === 0) {
    return { ok: false, error: "Add at least one number or email" };
  }

  const supabase = await createClient();

  const [qtnRes, itemsRes, settingsRes] = await Promise.all([
    supabase
      .from("quotations")
      .select("*")
      .eq("id", quotationId)
      .single(),
    supabase
      .from("quotation_items")
      .select("*")
      .eq("quotation_id", quotationId)
      .order("sr_no", { ascending: true }),
    getOrCreateCompanySettings(supabase),
  ]);

  if (qtnRes.error || !qtnRes.data || !settingsRes.data || !settingsRes.userId) {
    return { ok: false, error: "Quotation not found" };
  }

  const quotation = qtnRes.data as Quotation;
  const items = (itemsRes.data ?? []) as QuotationItem[];
  const settings = settingsRes.data as CompanySettings;

  const signatureDataUri = await getSignatureDataUri(settings);
  const buffer = await renderToBuffer(
    React.createElement(QuotationPdf, {
      quotation,
      items,
      settings,
      signatureDataUri,
    }) as unknown as React.ReactElement<DocumentProps>
  );

  const pdfPath = await uploadQuotationPdf(settingsRes.userId, quotation.qtn_no, buffer);
  const filename = `${sanitizeQtnFilename(quotation.qtn_no)}.pdf`;

  // One message per recipient: nobody sees the others, and each gets a result.
  const signedUrl =
    phones.valid.length > 0 && pdfPath ? await getQuotationPdfSignedUrl(pdfPath) : null;

  const sendAllWhatsApp = () =>
    Promise.all(
      phones.valid.map(async (to) => ({
        channel: "whatsapp" as const,
        recipient: to,
        ...(signedUrl
          ? await sendWhatsAppQuotation({
              to,
              warranty,
              customerName: quotation.customer_snapshot.name,
              qtnNo: quotation.qtn_no,
              documentUrl: signedUrl,
              filename,
            })
          : { ok: false, error: "Could not store the PDF for WhatsApp" }),
      }))
    );

  // One after another: Resend limits how many emails go out per second.
  const sendAllEmails = async () => {
    const out = [];
    for (const to of emails.valid) {
      const res = await sendQuotationEmail({
        to,
        replyTo: settings.email,
        warranty,
        customerName: quotation.customer_snapshot.name,
        qtnNo: quotation.qtn_no,
        filename,
        pdfBuffer: buffer,
      });
      out.push({ channel: "email" as const, recipient: to, ...res });
    }
    return out;
  };

  const sent = (await Promise.all([sendAllWhatsApp(), sendAllEmails()])).flat();

  const { error: logErr } = await supabase.from("quotation_sends").insert(
    sent.map((r) => ({
      quotation_id: quotation.id,
      channel: r.channel,
      recipient: r.recipient,
      status: r.ok ? "sent" : "failed",
      provider_id: "providerId" in r ? r.providerId ?? null : null,
      error: r.error ?? null,
    }))
  );
  if (logErr) console.error("Saving send history failed:", logErr.message);

  const results: SendResult[] = sent.map(({ channel, recipient, ok, error }) => ({
    channel,
    recipient,
    ok,
    error,
  }));

  const anySuccess = results.some((r) => r.ok);
  await supabase
    .from("quotations")
    .update({
      pdf_path: pdfPath ?? quotation.pdf_path,
      ...(anySuccess
        ? { status: "sent", sent_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", quotation.id);

  revalidatePath("/quotations");
  revalidatePath(`/quotations/${quotation.id}`);

  return { ok: true, data: { results } };
}
