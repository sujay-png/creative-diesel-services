import "server-only";
import { Resend } from "resend";
import { quotationMessage, type WarrantyType } from "@/lib/message-templates";

export interface EmailResult {
  ok: boolean;
  notConfigured?: boolean;
  providerId?: string;
  error?: string;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendQuotationEmail(opts: {
  to: string;
  replyTo?: string | null;
  warranty: WarrantyType;
  customerName: string;
  qtnNo: string;
  filename: string;
  pdfBuffer: Buffer;
}): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;

  if (!apiKey || !from) {
    return { ok: false, notConfigured: true, error: "Email not configured" };
  }

  const text = quotationMessage(opts.warranty, opts.customerName, opts.qtnNo);
  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: opts.to,
      ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
      subject: `Quotation ${opts.qtnNo} – Creative Diesel Services`,
      text,
      html: escapeHtml(text)
        .split("\n\n")
        .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
        .join(""),
      attachments: [{ filename: opts.filename, content: opts.pdfBuffer }],
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, providerId: data?.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}
