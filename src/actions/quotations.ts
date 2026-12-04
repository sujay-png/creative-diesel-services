"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { computeQuotationTotals } from "@/lib/gst";
import { amountInWords } from "@/lib/amount-in-words";
import {
  quotationPayloadSchema,
  type QuotationPayloadInput,
} from "@/lib/validators/quotation";
import type { ActionResult, Customer, Product } from "@/lib/types";

export async function saveQuotation(
  input: QuotationPayloadInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = quotationPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid quotation data",
    };
  }

  const data = parsed.data;
  const { lines, totals } = computeQuotationTotals(data.items, data.tax_mode);
  const words = amountInWords(totals.grand_total);

  const rpcPayload = {
    id: data.id || null,
    qtn_date: data.qtn_date,
    customer_id: data.customer_id || null,
    customer_snapshot: {
      ...data.customer_snapshot,
      gstin: data.customer_snapshot.gstin
        ? data.customer_snapshot.gstin.toUpperCase()
        : null,
    },
    service_type: data.service_type,
    site_id: data.site_id || data.customer_snapshot.engine_serial_no,
    service_date_from: data.service_date_from || null,
    service_date_to: data.service_date_to || null,
    place_of_supply:
      data.place_of_supply ||
      (data.customer_snapshot.site_location
        ? `SITE: ${data.customer_snapshot.site_location}`
        : null),
    reverse_charge: data.reverse_charge,
    tax_mode: data.tax_mode,
    bank_details: data.bank_details,
    terms: data.terms.filter((t) => t.trim().length > 0),
    signatory_phone: data.signatory_phone || null,
    ...totals,
    amount_in_words: words,
    items: lines.map((line, index) => ({
      sr_no: index + 1,
      product_id: data.items[index].product_id || null,
      material_no: data.items[index].material_no || null,
      description: data.items[index].description,
      hsn: data.items[index].hsn || null,
      qty: line.qty,
      gst_rate: line.gst_rate,
      rate: line.rate,
      rate_includes_gst: line.rate_includes_gst,
      total_value: line.total_value,
      taxable_value: line.taxable_value,
      cgst_rate: line.cgst_rate,
      cgst_amount: line.cgst_amount,
      sgst_rate: line.sgst_rate,
      sgst_amount: line.sgst_amount,
      igst_rate: line.igst_rate,
      igst_amount: line.igst_amount,
    })),
  };

  const supabase = await createClient();
  const { data: savedId, error } = await supabase.rpc("save_quotation", {
    p_payload: rpcPayload,
  });

  if (error || !savedId) {
    return { ok: false, error: error?.message ?? "Failed to save quotation" };
  }

  revalidatePath("/quotations");
  revalidatePath(`/quotations/${savedId}`);
  return { ok: true, data: { id: savedId as string } };
}

export async function deleteQuotation(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("quotations").delete().eq("id", id);
  if (error) {
    return { ok: false, error: error.message };
  }
  revalidatePath("/quotations");
  return { ok: true };
}

export async function searchCustomersForQuotation(
  query: string
): Promise<Customer[]> {
  const supabase = await createClient();
  let req = supabase
    .from("customers")
    .select("*")
    .order("name", { ascending: true })
    .limit(20);

  const q = query.trim();
  if (q) {
    req = req.or(`engine_serial_no.ilike.%${q}%,name.ilike.%${q}%`);
  }
  const { data } = await req;
  return (data ?? []) as Customer[];
}

export async function searchProductsForQuotation(
  query: string
): Promise<Product[]> {
  const supabase = await createClient();
  let req = supabase
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("material_no", { ascending: true })
    .limit(25);

  const q = query.trim();
  if (q) {
    req = req.or(`material_no.ilike.%${q}%,description.ilike.%${q}%`);
  }
  const { data } = await req;
  return (data ?? []) as Product[];
}
