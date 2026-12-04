import { z } from "zod";

export const productSchema = z.object({
  material_no: z.string().trim().min(1, "Material No is required"),
  description: z.string().trim().min(1, "Description is required"),
  hsn: z.string().trim().optional().nullable(),
  gst_rate: z
    .number()
    .min(0, "GST % must be >= 0")
    .max(100, "GST % must be <= 100"),
  rate: z.number().min(0, "Rate must be >= 0"),
  rate_includes_gst: z.boolean(),
  unit: z.string().trim().optional().nullable(),
  brand: z.string().trim().optional().nullable(),
  category: z.string().trim().optional().nullable(),
  is_active: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productSchema>;
