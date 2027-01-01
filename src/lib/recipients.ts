import { normalizeIndianPhone } from "@/lib/phone";

export const MAX_RECIPIENTS = 10;

/** Indian mobiles in any form, or a full international number starting with +. */
export function normalizePhone(input: string): string | null {
  const indian = normalizeIndianPhone(input);
  if (indian) return indian;
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") || digits.startsWith("91")) return null;
  return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
}

export function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : null;
}

/** A customer's emails are saved together, separated by commas. */
export function splitEmails(value: string | null | undefined): string[] {
  return (value ?? "").split(/[,;\n]+/).map((v) => v.trim()).filter(Boolean);
}

/** Clean list without repeats, plus whatever couldn't be read. */
export function cleanRecipients(
  values: (string | null | undefined)[],
  normalize: (v: string) => string | null
): { valid: string[]; invalid: string[] } {
  const valid = new Set<string>();
  const invalid: string[] = [];
  for (const v of values) {
    if (!v?.trim()) continue;
    const ok = normalize(v);
    if (ok) valid.add(ok);
    else invalid.push(v.trim());
  }
  return { valid: [...valid], invalid };
}
