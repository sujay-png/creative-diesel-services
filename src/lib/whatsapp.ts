import "server-only";

export interface WhatsAppResult {
  ok: boolean;
  notConfigured?: boolean;
  providerId?: string;
  error?: string;
}

function getWhatsAppConfig() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
  if (!phoneNumberId || !accessToken) {
    return null;
  }
  return { phoneNumberId, accessToken, apiVersion };
}

function formatToWaNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

export async function sendWhatsAppQuotation(opts: {
  to: string;
  documentUrl: string;
  filename: string;
  customerName: string;
  qtnNo: string;
  grandTotal: string;
}): Promise<WhatsAppResult> {
  const cfg = getWhatsAppConfig();
  const templateName = process.env.WHATSAPP_TEMPLATE_QUOTATION;

  if (!cfg || !templateName) {
    return { ok: false, notConfigured: true, error: "WhatsApp not configured" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formatToWaNumber(opts.to),
          type: "template",
          template: {
            name: templateName,
            language: { code: "en" },
            components: [
              {
                type: "header",
                parameters: [
                  {
                    type: "document",
                    document: {
                      link: opts.documentUrl,
                      filename: opts.filename,
                    },
                  },
                ],
              },
              {
                type: "body",
                parameters: [
                  { type: "text", text: opts.customerName },
                  { type: "text", text: opts.qtnNo },
                  { type: "text", text: opts.grandTotal },
                ],
              },
            ],
          },
        }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error?.message ?? `WhatsApp API error (${res.status})`,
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

export async function sendWhatsAppServiceReminder(opts: {
  to: string;
  customerName: string;
  engineSerialNo: string;
  siteLocation: string;
  dueDate: string;
}): Promise<WhatsAppResult> {
  const cfg = getWhatsAppConfig();
  const templateName = process.env.WHATSAPP_TEMPLATE_SERVICE_REMINDER;

  if (!cfg || !templateName) {
    return { ok: false, notConfigured: true, error: "WhatsApp not configured" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formatToWaNumber(opts.to),
          type: "template",
          template: {
            name: templateName,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: opts.customerName },
                  { type: "text", text: opts.engineSerialNo },
                  { type: "text", text: opts.siteLocation || "-" },
                  { type: "text", text: opts.dueDate },
                ],
              },
            ],
          },
        }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error?.message ?? `WhatsApp API error (${res.status})`,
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
