export type TaxMode = "intra" | "inter";

export interface LineItemInput {
  qty: number;
  rate: number;
  gst_rate: number;
  rate_includes_gst: boolean;
}

export interface ComputedLineItem extends LineItemInput {
  total_value: number;
  taxable_value: number;
  cgst_rate: number | null;
  cgst_amount: number | null;
  sgst_rate: number | null;
  sgst_amount: number | null;
  igst_rate: number | null;
  igst_amount: number | null;
  line_total_incl: number;
}

export interface QuotationTotals {
  total_qty: number;
  total_value: number;
  taxable_total: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  total_tax: number;
  round_off: number;
  grand_total: number;
}

/** Round to 2 decimal places using integer-scaled arithmetic to avoid float drift. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function extractStateCodeFromGstin(gstin?: string | null): string | null {
  if (!gstin) return null;
  const trimmed = gstin.trim().toUpperCase();
  if (/^[0-9]{2}/.test(trimmed)) {
    return trimmed.slice(0, 2);
  }
  return null;
}

const OTHER_STATES = [
  "andhra pradesh",
  "arunachal pradesh",
  "assam",
  "bihar",
  "chhattisgarh",
  "goa",
  "gujarat",
  "haryana",
  "himachal pradesh",
  "jharkhand",
  "kerala",
  "madhya pradesh",
  "maharashtra",
  "manipur",
  "meghalaya",
  "mizoram",
  "nagaland",
  "odisha",
  "punjab",
  "rajasthan",
  "sikkim",
  "tamil nadu",
  "telangana",
  "tripura",
  "uttar pradesh",
  "uttarakhand",
  "west bengal",
  "delhi",
  "chandigarh",
  "puducherry",
  "jammu",
  "kashmir",
  "ladakh",
];

export function inferTaxMode(opts: {
  companyStateCode?: string;
  customerGstin?: string | null;
  placeOfSupply?: string | null;
  override?: TaxMode | null;
}): { taxMode: TaxMode; assumedIntra: boolean; reason: string } {
  if (opts.override) {
    return {
      taxMode: opts.override,
      assumedIntra: false,
      reason: `Manual override (${opts.override === "intra" ? "CGST+SGST" : "IGST"})`,
    };
  }

  const companyCode = (opts.companyStateCode || "29").trim();
  const customerCode = extractStateCodeFromGstin(opts.customerGstin);

  if (customerCode) {
    if (customerCode === companyCode) {
      return {
        taxMode: "intra",
        assumedIntra: false,
        reason: `GSTIN state ${customerCode} matches company state ${companyCode}`,
      };
    }
    return {
      taxMode: "inter",
      assumedIntra: false,
      reason: `GSTIN state ${customerCode} differs from company state ${companyCode}`,
    };
  }

  const pos = (opts.placeOfSupply || "").toLowerCase();
  if (pos) {
    if (pos.includes("karnataka")) {
      return {
        taxMode: "intra",
        assumedIntra: false,
        reason: "Place of supply is in Karnataka",
      };
    }
    if (OTHER_STATES.some((s) => pos.includes(s))) {
      return {
        taxMode: "inter",
        assumedIntra: false,
        reason: "Place of supply is outside Karnataka",
      };
    }
  }

  return {
    taxMode: "intra",
    assumedIntra: true,
    reason: "No GSTIN provided; assumed intra-state (Karnataka)",
  };
}

export function computeLineItem(
  item: LineItemInput,
  taxMode: TaxMode
): ComputedLineItem {
  const qty = Number(item.qty) || 0;
  const rate = Number(item.rate) || 0;
  const gst = Number(item.gst_rate) || 0;

  const total_value = round2(qty * rate);
  const taxable_value = item.rate_includes_gst
    ? round2(total_value / (1 + gst / 100))
    : total_value;

  if (taxMode === "intra") {
    const halfRate = round2(gst / 2);
    const cgst = round2((taxable_value * (gst / 2)) / 100);
    const sgst = cgst;
    const line_total_incl = item.rate_includes_gst
      ? total_value
      : round2(taxable_value + cgst + sgst);

    return {
      ...item,
      total_value,
      taxable_value,
      cgst_rate: halfRate,
      cgst_amount: cgst,
      sgst_rate: halfRate,
      sgst_amount: sgst,
      igst_rate: null,
      igst_amount: null,
      line_total_incl,
    };
  }

  const igst = round2((taxable_value * gst) / 100);
  const line_total_incl = item.rate_includes_gst
    ? total_value
    : round2(taxable_value + igst);

  return {
    ...item,
    total_value,
    taxable_value,
    cgst_rate: null,
    cgst_amount: null,
    sgst_rate: null,
    sgst_amount: null,
    igst_rate: round2(gst),
    igst_amount: igst,
    line_total_incl,
  };
}

export function computeQuotationTotals(
  items: LineItemInput[],
  taxMode: TaxMode
): { lines: ComputedLineItem[]; totals: QuotationTotals } {
  const lines = items.map((item) => computeLineItem(item, taxMode));

  let total_qty = 0;
  let total_value = 0;
  let taxable_total = 0;
  let cgst_total = 0;
  let sgst_total = 0;
  let igst_total = 0;

  for (const l of lines) {
    total_qty += l.qty;
    total_value += l.total_value;
    taxable_total += l.taxable_value;
    cgst_total += l.cgst_amount ?? 0;
    sgst_total += l.sgst_amount ?? 0;
    igst_total += l.igst_amount ?? 0;
  }

  total_qty = round2(total_qty);
  total_value = round2(total_value);
  taxable_total = round2(taxable_total);
  cgst_total = round2(cgst_total);
  sgst_total = round2(sgst_total);
  igst_total = round2(igst_total);

  const total_tax = round2(cgst_total + sgst_total + igst_total);
  const pre_round = round2(taxable_total + total_tax);
  const grand_total = Math.round(pre_round);
  const round_off = round2(grand_total - pre_round);

  return {
    lines,
    totals: {
      total_qty,
      total_value,
      taxable_total,
      cgst_total,
      sgst_total,
      igst_total,
      total_tax,
      round_off,
      grand_total,
    },
  };
}
