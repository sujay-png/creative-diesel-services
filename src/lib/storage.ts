import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export function sanitizeQtnFilename(qtnNo: string): string {
  return qtnNo.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export async function uploadQuotationPdf(
  qtnNo: string,
  buffer: Buffer
): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const path = `${sanitizeQtnFilename(qtnNo)}.pdf`;
    const { error } = await admin.storage
      .from("quotations")
      .upload(path, buffer, {
        contentType: "application/pdf",
        upsert: true,
      });
    if (error) {
      console.error("Failed to upload quotation PDF:", error.message);
      return null;
    }
    return path;
  } catch (err) {
    console.error("Storage upload error:", err);
    return null;
  }
}

export async function getQuotationPdfSignedUrl(
  pdfPath: string,
  expiresInSeconds = 60 * 60 * 24 * 7
): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("quotations")
      .createSignedUrl(pdfPath, expiresInSeconds);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function getSignatureDataUri(
  signaturePath?: string | null
): Promise<string | null> {
  if (!signaturePath) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("branding")
      .download(signaturePath);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const ext = signaturePath.toLowerCase().endsWith(".jpg") ? "jpeg" : "png";
    return `data:image/${ext};base64,${base64}`;
  } catch {
    return null;
  }
}
