import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ownSignaturePath, quotationPdfPath } from "@/lib/storage-paths";
import type { CompanySettings } from "@/lib/types";

export async function uploadQuotationPdf(
  userId: string,
  qtnNo: string,
  buffer: Buffer
): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const path = quotationPdfPath(userId, qtnNo);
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

/**
 * Image format from the file's first bytes. The PDF renderer only supports
 * PNG and JPEG and trusts the data-URI type, so never go by file name.
 */
export function detectImageType(bytes: Uint8Array): "png" | "jpeg" | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  return null;
}

export async function getSignatureDataUri(
  settings: Pick<CompanySettings, "id" | "user_id" | "signature_path">
): Promise<string | null> {
  const signaturePath = ownSignaturePath(settings);
  if (!signaturePath) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("branding")
      .download(signaturePath);
    if (error || !data) return null;
    const bytes = Buffer.from(await data.arrayBuffer());
    const type = detectImageType(bytes);
    if (!type) {
      console.error(`Signature ${signaturePath} is not a PNG or JPEG; skipping.`);
      return null;
    }
    return `data:image/${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}
