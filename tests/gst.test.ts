import { describe, expect, it } from "vitest";
import {
  computeLineItem,
  computeQuotationTotals,
  inferTaxMode,
} from "../src/lib/gst";

describe("GST calculations", () => {
  it("computes line 1 from reference quotation (441 incl 18%)", () => {
    const line = computeLineItem(
      { qty: 1, rate: 441, gst_rate: 18, rate_includes_gst: true },
      "intra"
    );
    expect(line.total_value).toBe(441);
    expect(line.taxable_value).toBe(373.73);
    expect(line.cgst_rate).toBe(9);
    expect(line.cgst_amount).toBe(33.64);
    expect(line.sgst_rate).toBe(9);
    expect(line.sgst_amount).toBe(33.64);
    expect(line.igst_amount).toBeNull();
  });

  it("matches all 9 lines of the reference quotation", () => {
    const items = [
      { qty: 1, rate: 441, gst_rate: 18, rate_includes_gst: true },
      { qty: 1, rate: 287, gst_rate: 18, rate_includes_gst: true },
      { qty: 1, rate: 3210, gst_rate: 18, rate_includes_gst: true },
      { qty: 3, rate: 484, gst_rate: 18, rate_includes_gst: true },
      { qty: 1, rate: 230, gst_rate: 5, rate_includes_gst: true },
      { qty: 1, rate: 239, gst_rate: 18, rate_includes_gst: true },
      { qty: 1, rate: 30, gst_rate: 5, rate_includes_gst: true },
      { qty: 1, rate: 590, gst_rate: 18, rate_includes_gst: true },
      { qty: 1, rate: 2950, gst_rate: 18, rate_includes_gst: true },
    ];

    const { lines, totals } = computeQuotationTotals(items, "intra");

    expect(totals.total_qty).toBe(11);
    expect(totals.total_value).toBe(9429);
    expect(totals.taxable_total).toBe(8017.96);
    expect(lines[3].total_value).toBe(1452);
    expect(lines[3].taxable_value).toBe(1230.51);
    expect(lines[3].cgst_amount).toBe(110.75);
    expect(totals.grand_total).toBe(9429);
  });

  it("computes inter-state IGST", () => {
    const { lines, totals } = computeQuotationTotals(
      [{ qty: 2, rate: 500, gst_rate: 18, rate_includes_gst: false }],
      "inter"
    );
    expect(lines[0].taxable_value).toBe(1000);
    expect(lines[0].igst_rate).toBe(18);
    expect(lines[0].igst_amount).toBe(180);
    expect(lines[0].cgst_amount).toBeNull();
    expect(totals.igst_total).toBe(180);
    expect(totals.grand_total).toBe(1180);
  });

  it("infers tax mode from GSTIN state code", () => {
    expect(
      inferTaxMode({
        companyStateCode: "29",
        customerGstin: "29ANAPK4717H1Z0",
      }).taxMode
    ).toBe("intra");

    expect(
      inferTaxMode({
        companyStateCode: "29",
        customerGstin: "27AAAAA0000A1Z5",
      }).taxMode
    ).toBe("inter");

    const noGstin = inferTaxMode({ companyStateCode: "29" });
    expect(noGstin.taxMode).toBe("intra");
    expect(noGstin.assumedIntra).toBe(true);
  });
});
