"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSignatureDataUri } from "@/lib/storage";
import { normalizeIndianPhone } from "@/lib/phone";
import type { ActionResult, CompanySettings, ServiceType } from "@/lib/types";

export async function getSettingsBundle(): Promise<
  ActionResult<{
    settings: CompanySettings;
    serviceTypes: ServiceType[];
    signatureDataUri: string | null;
  }>
> {
  const supabase = await createClient();
  const [settingsRes, stRes] = await Promise.all([
    supabase.from("company_settings").select("*").eq("id", 1).single(),
    supabase
      .from("service_types")
      .select("*")
      .order("is_system", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  if (settingsRes.error || !settingsRes.data) {
    return { ok: false, error: settingsRes.error?.message ?? "Settings not found" };
  }

  const settings = settingsRes.data as CompanySettings;
  const signatureDataUri = await getSignatureDataUri(settings.signature_path);

  return {
    ok: true,
    data: {
      settings,
      serviceTypes: (stRes.data ?? []) as ServiceType[],
      signatureDataUri,
    },
  };
}

export async function updateCompanySettings(
  input: Omit<CompanySettings, "id" | "updated_at">
): Promise<ActionResult<CompanySettings>> {
  const supabase = await createClient();

  const normalizedNumbers = (input.reminder_whatsapp_numbers ?? [])
    .map((n) => normalizeIndianPhone(n) ?? n.trim())
    .filter((n) => n.length > 0);

  const { data, error } = await supabase
    .from("company_settings")
    .update({
      company_name: input.company_name.trim(),
      address_lines: input.address_lines.filter((l) => l.trim().length > 0),
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      gstin: input.gstin.trim().toUpperCase(),
      pan: input.pan?.trim().toUpperCase() || null,
      state_code: input.state_code.trim(),
      magiec_code: input.magiec_code.trim(),
      bank_details: input.bank_details,
      terms: input.terms.filter((t) => t.trim().length > 0),
      signatory_phone: input.signatory_phone?.trim() || null,
      signature_path: input.signature_path || null,
      reminder_whatsapp_numbers: normalizedNumbers,
      remind_customer_on_whatsapp: Boolean(input.remind_customer_on_whatsapp),
    })
    .eq("id", 1)
    .select()
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/quotations");
  return { ok: true, data: data as CompanySettings };
}

export async function uploadSignatureImage(
  formData: FormData
): Promise<ActionResult<{ path: string; dataUri: string | null }>> {
  const file = formData.get("file") as File | null;
  if (!file) {
    return { ok: false, error: "No file selected" };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Please upload a PNG or JPG image" };
  }

  const ext = file.name.toLowerCase().endsWith(".jpg") ? "jpg" : "png";
  const path = `signature.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminClient();
  const { error: uploadErr } = await admin.storage
    .from("branding")
    .upload(path, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return { ok: false, error: uploadErr.message };
  }

  const supabase = await createClient();
  await supabase
    .from("company_settings")
    .update({ signature_path: path })
    .eq("id", 1);

  const dataUri = await getSignatureDataUri(path);
  return { ok: true, data: { path, dataUri } };
}
