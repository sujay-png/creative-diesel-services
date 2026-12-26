"use server";

import React from "react";
import { revalidatePath } from "next/cache";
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
import { formatINR } from "@/lib/format";
import { getOrCreateCompanySettings } from "@/lib/company-settings";
import type {
  ActionResult,
  CompanySettings,
  Quotation,
  QuotationItem,
} from "@/lib/types";

export interface SendQuotationInput {
  quotationId: string;
  sendWhatsApp: boolean;
  whatsappPhone: string;
  sendEmail: boolean;
  emailAddress: string;
}

export interface SendChannelResult {
  channel: "whatsapp" | "email";
  ok: boolean;
  notConfigured?: boolean;
  error?: string;
}

export async function sendQuotationAction(
  input: SendQuotationInput
): Promise<ActionResult<{ results: SendChannelResult[] }>> {
  if (!input.sendWhatsApp && !input.sendEmail) {
    return { ok: false, error: "Select at least one channel" };
  }

  const supabase = await createClient();

  const [qtnRes, itemsRes, settingsRes] = await Promise.all([
    supabase
      .from("quotations")
      .select("*")
      .eq("id", input.quotationId)
      .single(),
    supabase
      .from("quotation_items")
      .select("*")
      .eq("quotation_id", input.quotationId)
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
  const grandTotalText = formatINR(quotation.grand_total);
  const results: SendChannelResult[] = [];

  if (input.sendWhatsApp) {
    const phone = input.whatsappPhone.trim();
    if (!phone) {
      results.push({
        channel: "whatsapp",
        ok: false,
        error: "WhatsApp number is empty",
      });
    } else {
      const signedUrl = pdfPath
        ? await getQuotationPdfSignedUrl(pdfPath)
        : null;
      const waRes = signedUrl
        ? await sendWhatsAppQuotation({
            to: phone,
            documentUrl: signedUrl,
            filename,
            customerName: quotation.customer_snapshot.name,
            qtnNo: quotation.qtn_no,
            grandTotal: grandTotalText,
          })
        : {
            ok: false,
            error: "Could not create signed PDF URL for WhatsApp",
          };

      await supabase.from("quotation_sends").insert({
        quotation_id: quotation.id,
        channel: "whatsapp",
        recipient: phone,
        status: waRes.ok ? "sent" : "failed",
        provider_id: waRes.providerId ?? null,
        error: waRes.error ?? null,
      });

      results.push({
        channel: "whatsapp",
        ok: waRes.ok,
        notConfigured: waRes.notConfigured,
        error: waRes.error,
      });
    }
  }

  if (input.sendEmail) {
    const email = input.emailAddress.trim();
    if (!email) {
      results.push({
        channel: "email",
        ok: false,
        error: "Email address is empty",
      });
    } else {
      const emailRes = await sendQuotationEmail({
        to: email,
        qtnNo: quotation.qtn_no,
        customerName: quotation.customer_snapshot.name,
        grandTotal: grandTotalText,
        filename,
        pdfBuffer: buffer,
      });

      await supabase.from("quotation_sends").insert({
        quotation_id: quotation.id,
        channel: "email",
        recipient: email,
        status: emailRes.ok ? "sent" : "failed",
        provider_id: emailRes.providerId ?? null,
        error: emailRes.error ?? null,
      });

      results.push({
        channel: "email",
        ok: emailRes.ok,
        notConfigured: emailRes.notConfigured,
        error: emailRes.error,
      });
    }
  }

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
