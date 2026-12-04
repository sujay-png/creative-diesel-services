import "server-only";
import { Resend } from "resend";

export interface EmailResult {
  ok: boolean;
  notConfigured?: boolean;
  providerId?: string;
  error?: string;
}

export async function sendQuotationEmail(opts: {
  to: string;
  qtnNo: string;
  customerName: string;
  grandTotal: string;
  filename: string;
  pdfBuffer: Buffer;
}): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;

  if (!apiKey || !from) {
    return { ok: false, notConfigured: true, error: "Email not configured" };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: opts.to,
      subject: `Quotation ${opts.qtnNo} – Creative Diesel Services`,
      html: `
        <p>Dear ${opts.customerName},</p>
        <p>Please find attached quotation <strong>${opts.qtnNo}</strong> for <strong>${opts.grandTotal}</strong>.</p>
        <p>Regards,<br/>Creative Diesel Services and Consultancy<br/>Mangalore</p>
      `,
      attachments: [
        {
          filename: opts.filename,
          content: opts.pdfBuffer,
        },
      ],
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
