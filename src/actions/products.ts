"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { productSchema, type ProductFormValues } from "@/lib/validators/product";
import type { ActionResult, Product } from "@/lib/types";

export async function createProduct(
  values: ProductFormValues
): Promise<ActionResult<Product>> {
  const parsed = productSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  const supabase = await createClient();
  const payload = {
    ...parsed.data,
    hsn: parsed.data.hsn || null,
    unit: parsed.data.unit || "NOS",
    brand: parsed.data.brand || null,
    category: parsed.data.category || null,
  };

  const { data, error } = await supabase
    .from("products")
    .insert(payload)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Material No "${payload.material_no}" already exists.`,
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/products");
  return { ok: true, data: data as Product };
}

export async function updateProduct(
  id: string,
  values: ProductFormValues
): Promise<ActionResult<Product>> {
  const parsed = productSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  const supabase = await createClient();
  const payload = {
    ...parsed.data,
    hsn: parsed.data.hsn || null,
    unit: parsed.data.unit || "NOS",
    brand: parsed.data.brand || null,
    category: parsed.data.category || null,
  };

  const { data, error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Material No "${payload.material_no}" already exists.`,
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/products");
  return { ok: true, data: data as Product };
}

export async function toggleProductActive(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/products");
  return { ok: true };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("products").delete().eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/products");
  return { ok: true };
}

export async function importProductsBatch(
  rows: ProductFormValues[]
): Promise<ActionResult<{ inserted: number; updated: number; skipped: number }>> {
  if (!rows.length) {
    return { ok: true, data: { inserted: 0, updated: 0, skipped: 0 } };
  }

  const validRows: ProductFormValues[] = [];
  let skipped = 0;

  for (const row of rows) {
    const parsed = productSchema.safeParse(row);
    if (parsed.success) {
      validRows.push({
        ...parsed.data,
        hsn: parsed.data.hsn || null,
        unit: parsed.data.unit || "NOS",
        brand: parsed.data.brand || null,
        category: parsed.data.category || null,
      });
    } else {
      skipped++;
    }
  }

  if (!validRows.length) {
    return { ok: true, data: { inserted: 0, updated: 0, skipped } };
  }

  const supabase = await createClient();
  const materialNos = validRows.map((r) => r.material_no);

  const { data: existing } = await supabase
    .from("products")
    .select("material_no")
    .in("material_no", materialNos);

  const existingSet = new Set((existing ?? []).map((e) => e.material_no));
  let updated = 0;
  let inserted = 0;
  for (const r of validRows) {
    if (existingSet.has(r.material_no)) updated++;
    else inserted++;
  }

  const { error } = await supabase
    .from("products")
    .upsert(validRows, { onConflict: "material_no" });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/products");
  return { ok: true, data: { inserted, updated, skipped } };
}
