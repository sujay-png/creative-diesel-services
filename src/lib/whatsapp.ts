import "server-only";
import {
  QUOTATION_MESSAGES,
  SERVICE_REMINDER,
  greetingName,
  type WarrantyType,
} from "@/lib/message-templates";
import { normalizePhone } from "@/lib/recipients";

export interface WhatsAppResult {
  ok: boolean;
  notConfigured?: boolean;
  providerId?: string;
  error?: string;
}

/** Meta error codes the office can act on, in plain words. */
const FRIENDLY_ERRORS: Record<number, string> = {
  190: "The WhatsApp access token is invalid or expired",
  131026: "This number can't receive WhatsApp messages",
  131042: "Add a payment method in Meta WhatsApp Manager",
  132001: "This message template isn't approved by Meta yet",
  132015: "Meta has paused this message template",
  132016: "Meta has disabled this message template",
};

async function sendTemplate(
  to: string,
  templateName: string,
  components: object[]
): Promise<WhatsAppResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
  if (!phoneNumberId || !accessToken) {
    return { ok: false, notConfigured: true, error: "WhatsApp not configured" };
  }

  // Meta needs the country code: 9742294150 must go out as 919742294150.
  const phone = normalizePhone(to);
  if (!phone) {
    return { ok: false, error: "Not a valid phone number" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone.slice(1),
          type: "template",
          template: {
            name: templateName,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en" },
            components,
          },
        }),
        signal: AbortSignal.timeout(20_000),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      const { code, message } = json?.error ?? {};
      console.error("WhatsApp send failed:", templateName, code, message);
      return {
        ok: false,
        error: FRIENDLY_ERRORS[code] ?? message ?? `WhatsApp API error (${res.status})`,
      };
    }
    return { ok: true, providerId: json?.messages?.[0]?.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "WhatsApp request failed",
    };
  }
}

/** Quotation PDF with the approved message for the chosen warranty type. */
export function sendWhatsAppQuotation(opts: {
  to: string;
  warranty: WarrantyType;
  customerName: string;
  qtnNo: string;
  documentUrl: string;
  filename: string;
}): Promise<WhatsAppResult> {
  return sendTemplate(opts.to, QUOTATION_MESSAGES[opts.warranty].whatsappTemplate, [
    {
      type: "header",
      parameters: [
        {
          type: "document",
          document: { link: opts.documentUrl, filename: opts.filename },
        },
      ],
    },
    {
      type: "body",
      parameters: [greetingName(opts.customerName), opts.qtnNo].map((text) => ({
        type: "text",
        text,
      })),
    },
  ]);
}

export function sendWhatsAppServiceReminder(opts: {
  to: string;
  customerName: string;
  engineSerialNo: string;
  siteLocation: string;
  dueDate: string;
}): Promise<WhatsAppResult> {
  return sendTemplate(
    opts.to,
    process.env.WHATSAPP_TEMPLATE_SERVICE_REMINDER || SERVICE_REMINDER.whatsappTemplate,
    [
      {
        type: "body",
        parameters: [
          opts.customerName,
          opts.engineSerialNo,
          opts.siteLocation || "-",
          opts.dueDate,
        ].map((text) => ({ type: "text", text })),
      },
    ]
  );
}
