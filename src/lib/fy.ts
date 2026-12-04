import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { addMonths, format } from "date-fns";

export const IST_TIMEZONE = "Asia/Kolkata";

function parseDateInput(dateInput: Date | string): Date {
  if (dateInput instanceof Date) return dateInput;
  // If YYYY-MM-DD string, interpret at noon IST to avoid UTC boundary shifts
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return new Date(`${dateInput}T12:00:00+05:30`);
  }
  return new Date(dateInput);
}

/**
 * Compute Indian Financial Year suffix (Apr–Mar) in Asia/Kolkata.
 * e.g. 2026-11-07 -> '26-27', 2027-02-01 -> '26-27', 2027-04-01 -> '27-28'
 */
export function getIndianFy(dateInput: Date | string): string {
  const date = parseDateInput(dateInput);
  const zoned = toZonedTime(date, IST_TIMEZONE);
  const year = zoned.getFullYear();
  const month = zoned.getMonth() + 1; // 1-12
  const startYear = month < 4 ? year - 1 : year;
  const endYear = startYear + 1;
  const pad = (n: number) => String(n % 100).padStart(2, "0");
  return `${pad(startYear)}-${pad(endYear)}`;
}

export function todayIST(): string {
  return formatInTimeZone(new Date(), IST_TIMEZONE, "yyyy-MM-dd");
}

export function formatDateIST(dateInput: Date | string): string {
  const date = parseDateInput(dateInput);
  return formatInTimeZone(date, IST_TIMEZONE, "dd-MMM-yyyy");
}

export function addMonthsIST(dateStr: string, months: number): string {
  const d = parseDateInput(dateStr);
  return format(addMonths(d, months), "yyyy-MM-dd");
}
