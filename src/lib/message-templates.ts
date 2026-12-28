/**
 * The two quotation messages. This is the single source for the email text, the
 * preview in the Send dialog and the templates submitted to Meta
 * (`npm run whatsapp:templates`).
 *
 * WhatsApp sends the text Meta approved, not this file: after changing a
 * message here, submit it again and wait for approval.
 */

export type WarrantyType = "under_warranty" | "out_of_warranty";

/** Always pre-filled next to the client's own number and email. */
export const OFFICE_COPY = {
  phone: "+919742294150",
  email: "creativediesel@gmail.com",
} as const;

const CLOSING = `We request you to kindly send the purchase order along with the payment, which will help us provide you the best and most prompt service.

Contact: +91 9742294148
+91 9742294150
Mail: creativediesel@gmail.com

Thanking you & regards,
Akshatha
Creative Diesel Services and Consultancy
Mangalore - 575006`;

/** {{1}} is the client's name, {{2}} the quotation number. */
export const QUOTATION_MESSAGES: Record<
  WarrantyType,
  { label: string; hint: string; whatsappTemplate: string; body: string }
> = {
  under_warranty: {
    label: "Under warranty",
    hint: "Labour free service",
    whatsappTemplate: "quotation_under_warranty",
    body: `Dear {{1}},

Thank you very much for choosing a Mahindra Powerol make DG set. We are an authorized sales dealer and service provider for Mahindra Powerol make DG sets.

Your DG set is due for warranty labour-free service. Please find attached quotation {{2}} for the parts and consumables required to carry out the warranty labour-free service. Please feel free to call 9742294148 or 9742294150 if you have any queries.

${CLOSING}`,
  },
  out_of_warranty: {
    label: "Out of warranty",
    hint: "Regular paid service",
    whatsappTemplate: "quotation_out_of_warranty",
    body: `Dear {{1}},

Thank you very much for choosing a Mahindra Powerol make DG set. We are an authorized sales dealer and service provider for Mahindra Powerol make DG sets for Dakshina Kannada, Udupi and Uttara Kannada districts.

Your DG set is due for service. Please find attached quotation {{2}} to carry out the service. Please feel free to call 9742294148 or 9742294150 if you have any queries.

${CLOSING}`,
  },
};

/** Sample values for {{1}} and {{2}} in Meta's review. */
export const QUOTATION_EXAMPLE = ["Ravi Traders", "CDSC:001/26-27"] as const;

/** The client's name on one line, as Meta requires for template values. */
export function greetingName(customerName: string | null | undefined): string {
  return (customerName ?? "").replace(/\s+/g, " ").trim().slice(0, 60).trim() || "Sir/Madam";
}

/** The full message as the client reads it. */
export function quotationMessage(
  warranty: WarrantyType,
  customerName: string | null | undefined,
  qtnNo: string
): string {
  return QUOTATION_MESSAGES[warranty].body
    .replace("{{1}}", () => greetingName(customerName))
    .replace("{{2}}", () => qtnNo);
}

export const SERVICE_REMINDER = {
  whatsappTemplate: "service_due_reminder",
  body: `*Service due reminder*

Customer: *{{1}}*
Engine No: *{{2}}*
Site: *{{3}}*
Due date: *{{4}}*

Please schedule the service at your earliest convenience.

Creative Diesel Services and Consultancy`,
  example: ["Ravi Traders", "N4H23M14845", "Belthangady", "15-Jan-2027"],
} as const;
