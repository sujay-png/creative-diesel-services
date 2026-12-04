import { z } from "zod";

export const quotationItemInputSchema = z.object({
  product_id: z.string().uuid().optional().nullable(),
  material_no: z.string().trim().optional().nullable(),
  description: z.string().trim().min(1, "Item description is required"),
  hsn: z.string().trim().optional().nullable(),
  qty: z.number().positive("Qty must be > 0"),
  gst_rate: z.number().min(0).max(100),
  rate: z.number().min(0),
  rate_includes_gst: z.boolean(),
});

export const quotationPayloadSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  qtn_date: z.string().min(1, "Quotation date is required"),
  customer_id: z.string().uuid().optional().nullable(),
  customer_snapshot: z.object({
    name: z.string().trim().min(1, "Bill-to party name is required"),
    address: z.string().trim().optional().nullable(),
    gstin: z.string().trim().optional().nullable(),
    engine_serial_no: z.string().trim().min(1, "Engine No is required"),
    engine_model: z.string().trim().optional().nullable(),
    site_location: z.string().trim().optional().nullable(),
    contact_number: z.string().trim().optional().nullable(),
    email: z.string().trim().optional().nullable(),
  }),
  service_type: z.string().trim().min(1, "Service type is required"),
  site_id: z.string().trim().optional().nullable(),
  service_date_from: z.string().optional().nullable(),
  service_date_to: z.string().optional().nullable(),
  place_of_supply: z.string().trim().optional().nullable(),
  reverse_charge: z.boolean(),
  tax_mode: z.enum(["intra", "inter"]),
  bank_details: z.object({
    name: z.string().trim().min(1, "Bank account name is required"),
    bank: z.string().trim().min(1, "Bank name is required"),
    account_no: z.string().trim().min(1, "Account number is required"),
    ifsc: z.string().trim().min(1, "IFSC is required"),
  }),
  terms: z.array(z.string().trim()).min(1, "At least one term is required"),
  signatory_phone: z.string().trim().optional().nullable(),
  items: z
    .array(quotationItemInputSchema)
    .min(1, "At least one line item is required"),
});

export type QuotationPayloadInput = z.infer<typeof quotationPayloadSchema>;
