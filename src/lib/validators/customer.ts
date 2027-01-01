import { z } from "zod";
import { normalizeIndianPhone } from "@/lib/phone";
import { normalizeEmail, splitEmails } from "@/lib/recipients";

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const customerSchema = z
  .object({
    name: z.string().trim().min(1, "Customer name is required"),
    customer_type: z.enum(["individual", "company"]),
    address: z.string().trim().optional().nullable(),
    engine_serial_no: z.string().trim().min(1, "Engine Serial No. is required"),
    engine_model: z.string().trim().optional().nullable(),
    site_location: z.string().trim().optional().nullable(),
    contact_person: z.string().trim().optional().nullable(),
    contact_number: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (val) => !val || normalizeIndianPhone(val) !== null,
        "Enter a valid 10-digit Indian mobile number"
      ),
    email: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (val) => splitEmails(val).every(normalizeEmail),
        "Enter valid email addresses"
      ),
    gstin: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (val) => !val || GSTIN_REGEX.test(val.toUpperCase()),
        "Invalid 15-character GSTIN format"
      ),
    commissioning_date: z.string().optional().nullable(),
    next_service_date: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.commissioning_date && data.next_service_date) {
        return data.next_service_date >= data.commissioning_date;
      }
      return true;
    },
    {
      message: "Next service date must be on or after commissioning date",
      path: ["next_service_date"],
    }
  );

export type CustomerFormValues = z.infer<typeof customerSchema>;
