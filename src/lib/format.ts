import { formatDateIST } from "./fy";

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatNumberIN(
  amount: number | string | null | undefined
): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDateDisplay(
  dateInput?: string | Date | null
): string {
  if (!dateInput) return "—";
  try {
    return formatDateIST(dateInput);
  } catch {
    return "—";
  }
}
