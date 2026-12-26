"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { detectImageType, getSignatureDataUri } from "@/lib/storage";
import { cleanSignatureImage, SignatureCleanupError } from "@/lib/signature-image";
import { normalizeIndianPhone } from "@/lib/phone";
import { getOrCreateCompanySettings } from "@/lib/company-settings";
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
    getOrCreateCompanySettings(supabase),
    supabase
      .from("service_types")
      .select("*")
      .order("is_system", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  if (settingsRes.error || !settingsRes.data) {
    return { ok: false, error: settingsRes.error ?? "Settings not found" };
  }

  const settings = settingsRes.data;
  const signatureDataUri = await getSignatureDataUri(settings);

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
  const { data: existing, userId, error: settingsErr } =
    await getOrCreateCompanySettings(supabase);

  if (settingsErr || !existing || !userId) {
    return { ok: false, error: settingsErr ?? "Not authenticated" };
  }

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
      // signature_path is set only by uploadSignatureImage, never from the browser
      reminder_whatsapp_numbers: normalizedNumbers,
      remind_customer_on_whatsapp: Boolean(input.remind_customer_on_whatsapp),
    })
    .eq("user_id", userId)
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
): Promise<
  ActionResult<{ path: string; dataUri: string | null; cleaned: boolean }>
> {
  const file = formData.get("file") as File | null;
  if (!file) {
    return { ok: false, error: "No file selected" };
  }
  // Phone photos are big; the cleaned PNG that gets stored is small.
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "Signature image must be under 10 MB" };
  }
  const cleanUp = formData.get("cleanUp") !== "false";
  const buffer = Buffer.from(await file.arrayBuffer());

  let bytes: Buffer;
  let type: "png" | "jpeg";
  let cleaned = false;

  if (cleanUp) {
    // Remove paper background, recolour ink, crop: always yields a transparent PNG.
    try {
      const result = await cleanSignatureImage(buffer);
      bytes = result.png;
      type = "png";
      cleaned = result.removedBackground;
    } catch (err) {
      if (err instanceof SignatureCleanupError) {
        return { ok: false, error: err.message };
      }
      console.error("Signature cleanup failed:", err);
      return { ok: false, error: "Couldn't read this image. Please upload a PNG or JPG photo." };
    }
  } else {
    // Stored as-is. Go by the actual bytes, not the file name: the PDF renderer
    // only reads PNG/JPEG and fails silently on anything else (e.g. WebP, HEIC).
    const detected = detectImageType(buffer);
    if (!detected) {
      return { ok: false, error: "Please upload a PNG or JPG image (WebP/HEIC are not supported in PDFs)" };
    }
    bytes = buffer;
    type = detected;
  }

  const supabase = await createClient();
  const { data: settings, userId, error: settingsErr } =
    await getOrCreateCompanySettings(supabase);
  if (settingsErr || !settings || !userId) {
    return { ok: false, error: settingsErr ?? "Not authenticated" };
  }

  const ext = type === "png" ? "png" : "jpg";
  const path = `${userId}/signature.${ext}`;

  const admin = createAdminClient();
  const { error: uploadErr } = await admin.storage
    .from("branding")
    .upload(path, bytes, {
      contentType: `image/${type}`,
      upsert: true,
    });

  if (uploadErr) {
    return { ok: false, error: uploadErr.message };
  }

  // Remove the old signature saved under the other extension, if any.
  await admin.storage
    .from("branding")
    .remove([`${userId}/${ext === "png" ? "signature.jpg" : "signature.png"}`]);

  const { error: saveErr } = await supabase
    .from("company_settings")
    .update({ signature_path: path })
    .eq("user_id", userId);
  if (saveErr) {
    return { ok: false, error: saveErr.message };
  }

  const dataUri = await getSignatureDataUri({ ...settings, signature_path: path });
  return { ok: true, data: { path, dataUri, cleaned } };
}
