import type { CompanySettings } from "@/lib/types";

/**
 * Storage is read and written with the service-role key, which skips row-level
 * security. Every path must therefore be tied to the signed-in user here.
 */

export function sanitizeQtnFilename(qtnNo: string): string {
  return qtnNo.replace(/[^a-zA-Z0-9_-]/g, "_");
}

/** Quotation numbers repeat across users, so each user has their own folder. */
export function quotationPdfPath(userId: string, qtnNo: string): string {
  return `${userId}/${sanitizeQtnFilename(qtnNo)}.pdf`;
}

/** The user's own signature file, or null when the stored path isn't theirs. */
export function ownSignaturePath(
  settings: Pick<CompanySettings, "id" | "user_id" | "signature_path">
): string | null {
  const { id, user_id, signature_path: path } = settings;
  if (!path || !user_id) return null;
  if (path === `${user_id}/signature.png` || path === `${user_id}/signature.jpg`) {
    return path;
  }
  // Uploaded before per-user folders existed, when row 1 was the only account.
  // `id` is the primary key, so no other account can claim row 1.
  if (id === 1 && (path === "signature.png" || path === "signature.jpg")) return path;
  return null;
}
