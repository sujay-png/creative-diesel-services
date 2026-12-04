"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, ServiceType } from "@/lib/types";

export async function addServiceType(
  name: string
): Promise<ActionResult<ServiceType>> {
  const clean = name.trim().toUpperCase();
  if (!clean) {
    return { ok: false, error: "Service type name is required" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_types")
    .insert({ name: clean, is_system: false })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: `"${clean}" already exists` };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/quotations");
  revalidatePath("/service");
  return { ok: true, data: data as ServiceType };
}

export async function deleteServiceType(id: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("service_types")
    .select("is_system, name")
    .eq("id", id)
    .single();

  if (existing?.is_system) {
    return { ok: false, error: `"${existing.name}" is a system type and cannot be deleted.` };
  }

  const { error } = await supabase.from("service_types").delete().eq("id", id);
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/quotations");
  revalidatePath("/service");
  return { ok: true };
}
