/**
 * Normalise Indian mobile numbers to E.164 (+91XXXXXXXXXX).
 * Returns null if input is empty or invalid.
 */
export function normalizeIndianPhone(input?: string | null): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  if (!digits) return null;

  let local = digits;
  if (local.length === 12 && local.startsWith("91")) {
    local = local.slice(2);
  } else if (local.length === 11 && local.startsWith("0")) {
    local = local.slice(1);
  }

  if (local.length === 10 && /^[6-9]\d{9}$/.test(local)) {
    return `+91${local}`;
  }

  return null;
}

export function isValidIndianPhone(input?: string | null): boolean {
  return normalizeIndianPhone(input) !== null;
}
