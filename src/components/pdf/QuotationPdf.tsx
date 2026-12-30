import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import { formatDateDisplay, formatNumberIN } from "@/lib/format";
import type {
  CompanySettings,
  Quotation,
  QuotationItem,
} from "@/lib/types";

const BORDER = "0.6pt solid #000000";

const styles = StyleSheet.create({
  page: {
    size: "A4 landscape",
    paddingTop: 18,
    paddingBottom: 24,
    paddingHorizontal: 22,
    fontFamily: "Helvetica",
    fontSize: 7.5,
    color: "#000000",
    backgroundColor: "#ffffff",
  },
  topLabel: {
    fontSize: 7,
    textAlign: "right",
    marginBottom: 2,
  },
  outerBox: {
    border: BORDER,
  },
  topBand: {
    flexDirection: "row",
    borderBottom: BORDER,
  },
  topLeft: {
    width: "26%",
    padding: 4,
    borderRight: BORDER,
    justifyContent: "space-between",
  },
  topCenter: {
    width: "48%",
    padding: 4,
    borderRight: BORDER,
    alignItems: "center",
    textAlign: "center",
  },
  topRight: {
    width: "26%",
    padding: 4,
    justifyContent: "flex-start",
  },
  kvRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  kvLabel: {
    width: "42%",
    fontSize: 7,
  },
  kvValue: {
    width: "58%",
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
  },
  companyName: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    marginBottom: 2,
  },
  companySub: {
    fontSize: 7,
    marginBottom: 1.5,
  },
  qtnHeading: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    marginTop: 3,
    marginBottom: 1,
  },
  ruleSub: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
  },
  secondBand: {
    flexDirection: "row",
    borderBottom: BORDER,
  },
  billTo: {
    width: "52%",
    padding: 4,
    borderRight: BORDER,
  },
  placeOfSupply: {
    width: "48%",
    padding: 4,
  },
  sectionUnderline: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    textDecoration: "underline",
    marginBottom: 2,
  },
  boldText: {
    fontFamily: "Helvetica-Bold",
  },
  tableHeader: {
    flexDirection: "row",
    borderBottom: BORDER,
    backgroundColor: "#f8f8f8",
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottom: "0.4pt solid #cccccc",
    fontSize: 7,
    minHeight: 15,
  },
  totalRow: {
    flexDirection: "row",
    borderTop: BORDER,
    borderBottom: BORDER,
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    minHeight: 16,
  },
  cell: {
    paddingHorizontal: 2.5,
    paddingVertical: 2,
    borderRight: BORDER,
    justifyContent: "center",
  },
  cellLast: {
    paddingHorizontal: 2.5,
    paddingVertical: 2,
    justifyContent: "center",
  },
  right: {
    textAlign: "right",
  },
  center: {
    textAlign: "center",
  },
  taxGroupHeader: {
    borderRight: BORDER,
    width: "8.5%",
    flexDirection: "column",
  },
  taxGroupHeaderLast: {
    width: "8.5%",
    flexDirection: "column",
  },
  taxGroupTop: {
    borderBottom: BORDER,
    textAlign: "center",
    paddingVertical: 2,
    paddingHorizontal: 1,
    fontSize: 6,
    lineHeight: 1.15,
  },
  taxGroupSubRow: {
    flexDirection: "row",
  },
  taxSubRate: {
    width: "41%",
    borderRight: BORDER,
    textAlign: "center",
    paddingVertical: 1.5,
    fontSize: 6.5,
  },
  taxSubAmt: {
    width: "59%",
    textAlign: "center",
    paddingVertical: 1.5,
    fontSize: 6.5,
  },
  summaryBand: {
    flexDirection: "row",
  },
  summaryLeft: {
    width: "66%",
    padding: 5,
    borderRight: BORDER,
    justifyContent: "space-between",
  },
  summaryRight: {
    width: "34%",
    padding: 5,
    justifyContent: "space-between",
  },
  totalsLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
    fontSize: 7.5,
  },
  grandTotalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTop: BORDER,
    borderBottom: BORDER,
    paddingVertical: 2.5,
    marginTop: 2,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  signatoryBlock: {
    marginTop: 14,
    alignItems: "center",
    textAlign: "center",
  },
  signatureImage: {
    width: 90,
    height: 36,
    objectFit: "contain",
    marginVertical: 3,
  },
  footer: {
    position: "absolute",
    bottom: 8,
    left: 22,
    right: 22,
    flexDirection: "row",
    justifyContent: "flex-end", // page number on the right
    fontSize: 6.8,
    color: "#444444",
  },
});

const COL = {
  sr: "3.5%",
  mat: "10%",
  desc: "24.5%",
  hsn: "6.5%",
  qty: "4.5%",
  gst: "4.5%",
  rate: "6.5%",
  total: "7%",
  taxable: "7.5%",
  taxRate: "3.5%",
  taxAmt: "5%",
};

interface QuotationPdfProps {
  quotation: Quotation;
  items: QuotationItem[];
  settings: CompanySettings;
  signatureDataUri?: string | null;
}

export function QuotationPdf({
  quotation,
  items,
  settings,
  signatureDataUri,
}: QuotationPdfProps) {
  const isIntra = quotation.tax_mode === "intra";
  const snap = quotation.customer_snapshot;

  return (
    <Document title={`Quotation ${quotation.qtn_no}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.topLabel} fixed>
          Original for Recipient
        </Text>

        {/* Fixed Header & Table Header repeated on every page */}
        <View style={{ borderTop: BORDER, borderLeft: BORDER, borderRight: BORDER }} fixed>
          {/* Top Band */}
          <View style={styles.topBand}>
            <View style={styles.topLeft}>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>MAGIEC Code:</Text>
                <Text style={styles.kvValue}>{settings.magiec_code}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Service Type:</Text>
                <Text style={styles.kvValue}>{quotation.service_type}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Engine No:</Text>
                <Text style={styles.kvValue}>{snap.engine_serial_no}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Model:</Text>
                <Text style={styles.kvValue}>{snap.engine_model || "-"}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Site ID :</Text>
                <Text style={styles.kvValue}>{quotation.site_id || "-"}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Site Location:</Text>
                <Text style={styles.kvValue}>{snap.site_location || "-"}</Text>
              </View>
            </View>

            <View style={styles.topCenter}>
              <Text style={styles.companyName}>{settings.company_name}</Text>
              {settings.address_lines.map((line, i) => (
                <Text key={i} style={styles.companySub}>
                  {line}
                </Text>
              ))}
              <Text style={styles.companySub}>
                PH:{settings.phone || ""}   {settings.email || ""}
              </Text>
              <Text style={[styles.companySub, styles.boldText]}>
                GSTIN - {settings.gstin}     &amp;     PAN - {settings.pan || ""}
              </Text>
              <Text style={styles.qtnHeading}>QUOTATION</Text>
              <Text style={styles.ruleSub}>
                Invoice under Rule 46 of CGST Rules 2017
              </Text>
            </View>

            <View style={styles.topRight}>
              <View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>QTN NO:</Text>
                  <Text style={styles.kvValue}>{quotation.qtn_no}</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>DATE:</Text>
                  <Text style={styles.kvValue}>
                    {formatDateDisplay(quotation.qtn_date)}
                  </Text>
                </View>
                {quotation.service_due_date ? (
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>DUE DATE:</Text>
                    <Text style={styles.kvValue}>
                      {formatDateDisplay(quotation.service_due_date)}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 7.5, marginTop: 12 }}>
                Tax is payable on reverse charge -{" "}
                <Text style={styles.boldText}>
                  {quotation.reverse_charge ? "YES" : "NO"}
                </Text>
              </Text>
            </View>
          </View>

          {/* Second Band */}
          <View style={styles.secondBand}>
            <View style={styles.billTo}>
              <Text style={styles.sectionUnderline}>Bill to Party</Text>
              <Text style={styles.boldText}>{snap.name}</Text>
              {snap.address ? (
                <Text style={{ fontSize: 7, marginTop: 1 }}>{snap.address}</Text>
              ) : null}
              <Text style={[styles.boldText, { marginTop: 2 }]}>
                GSTIN: {snap.gstin || "-"}
              </Text>
            </View>
            <View style={styles.placeOfSupply}>
              <Text style={styles.sectionUnderline}>
                Place of supply / Consignee Address :
              </Text>
              <Text style={styles.boldText}>
                {quotation.place_of_supply || "-"}
              </Text>
            </View>
          </View>

          {/* Table Header */}
          <View style={styles.tableHeader}>
            <View style={[styles.cell, { width: COL.sr }]}>
              <Text style={styles.center}>Sr. No.</Text>
            </View>
            <View style={[styles.cell, { width: COL.mat }]}>
              <Text style={styles.center}>Material No.</Text>
            </View>
            <View style={[styles.cell, { width: COL.desc }]}>
              <Text style={styles.center}>Description Goods</Text>
            </View>
            <View style={[styles.cell, { width: COL.hsn }]}>
              <Text style={styles.center}>HSN</Text>
            </View>
            <View style={[styles.cell, { width: COL.qty }]}>
              <Text style={styles.center}>Qty.</Text>
            </View>
            <View style={[styles.cell, { width: COL.gst }]}>
              <Text style={styles.center}>GST RATE</Text>
            </View>
            <View style={[styles.cell, { width: COL.rate }]}>
              <Text style={styles.center}>Rate</Text>
            </View>
            <View style={[styles.cell, { width: COL.total }]}>
              <Text style={styles.center}>Total Value</Text>
            </View>
            <View style={[styles.cell, { width: COL.taxable }]}>
              <Text style={styles.center}>Taxable Value</Text>
            </View>

            {/* CGST Group */}
            <View style={styles.taxGroupHeader}>
              <Text style={styles.taxGroupTop}>{"Central Tax\n(CGST)"}</Text>
              <View style={styles.taxGroupSubRow}>
                <Text style={styles.taxSubRate}>Rate</Text>
                <Text style={styles.taxSubAmt}>Amount</Text>
              </View>
            </View>

            {/* SGST Group */}
            <View style={styles.taxGroupHeader}>
              <Text style={styles.taxGroupTop}>{"State/UT Tax\n(SGST/UTGST)"}</Text>
              <View style={styles.taxGroupSubRow}>
                <Text style={styles.taxSubRate}>Rate</Text>
                <Text style={styles.taxSubAmt}>Amount</Text>
              </View>
            </View>

            {/* IGST Group */}
            <View style={styles.taxGroupHeaderLast}>
              <Text style={styles.taxGroupTop}>{"Integrated Tax\n(IGST)"}</Text>
              <View style={styles.taxGroupSubRow}>
                <Text style={styles.taxSubRate}>Rate</Text>
                <Text style={styles.taxSubAmt}>Amount</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Table Body */}
        <View style={{ borderLeft: BORDER, borderRight: BORDER }}>
          {items.map((item) => (
            <View key={item.id} style={styles.tableRow} wrap={false}>
              <View style={[styles.cell, { width: COL.sr }]}>
                <Text style={styles.center}>{item.sr_no}</Text>
              </View>
              <View style={[styles.cell, { width: COL.mat }]}>
                <Text>{item.material_no || "-"}</Text>
              </View>
              <View style={[styles.cell, { width: COL.desc }]}>
                <Text>{item.description}</Text>
              </View>
              <View style={[styles.cell, { width: COL.hsn }]}>
                <Text style={styles.center}>{item.hsn || "-"}</Text>
              </View>
              <View style={[styles.cell, { width: COL.qty }]}>
                <Text style={styles.center}>{Number(item.qty)}</Text>
              </View>
              <View style={[styles.cell, { width: COL.gst }]}>
                <Text style={styles.center}>{Number(item.gst_rate)}%</Text>
              </View>
              <View style={[styles.cell, { width: COL.rate }]}>
                <Text style={styles.right}>{formatNumberIN(item.rate)}</Text>
              </View>
              <View style={[styles.cell, { width: COL.total }]}>
                <Text style={styles.right}>
                  {formatNumberIN(item.total_value)}
                </Text>
              </View>
              <View style={[styles.cell, { width: COL.taxable }]}>
                <Text style={styles.right}>
                  {formatNumberIN(item.taxable_value)}
                </Text>
              </View>

              {/* CGST */}
              <View style={[styles.cell, { width: COL.taxRate }]}>
                <Text style={styles.center}>
                  {isIntra && item.cgst_rate != null
                    ? `${Number(item.cgst_rate)}%`
                    : "-"}
                </Text>
              </View>
              <View style={[styles.cell, { width: COL.taxAmt }]}>
                <Text style={styles.right}>
                  {isIntra && item.cgst_amount != null
                    ? formatNumberIN(item.cgst_amount)
                    : "-"}
                </Text>
              </View>

              {/* SGST */}
              <View style={[styles.cell, { width: COL.taxRate }]}>
                <Text style={styles.center}>
                  {isIntra && item.sgst_rate != null
                    ? `${Number(item.sgst_rate)}%`
                    : "-"}
                </Text>
              </View>
              <View style={[styles.cell, { width: COL.taxAmt }]}>
                <Text style={styles.right}>
                  {isIntra && item.sgst_amount != null
                    ? formatNumberIN(item.sgst_amount)
                    : "-"}
                </Text>
              </View>

              {/* IGST */}
              <View style={[styles.cell, { width: COL.taxRate }]}>
                <Text style={styles.center}>
                  {!isIntra && item.igst_rate != null
                    ? `${Number(item.igst_rate)}%`
                    : "-"}
                </Text>
              </View>
              <View style={[styles.cellLast, { width: COL.taxAmt }]}>
                <Text style={styles.right}>
                  {!isIntra && item.igst_amount != null
                    ? formatNumberIN(item.igst_amount)
                    : "-"}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Flexible spacer with vertical column lines so the quotation fills the full page height */}
        <View
          style={{
            flexGrow: 1,
            flexDirection: "row",
            borderLeft: BORDER,
            borderRight: BORDER,
            minHeight: 16,
          }}
        >
          <View style={{ width: COL.sr, borderRight: BORDER }} />
          <View style={{ width: COL.mat, borderRight: BORDER }} />
          <View style={{ width: COL.desc, borderRight: BORDER }} />
          <View style={{ width: COL.hsn, borderRight: BORDER }} />
          <View style={{ width: COL.qty, borderRight: BORDER }} />
          <View style={{ width: COL.gst, borderRight: BORDER }} />
          <View style={{ width: COL.rate, borderRight: BORDER }} />
          <View style={{ width: COL.total, borderRight: BORDER }} />
          <View style={{ width: COL.taxable, borderRight: BORDER }} />
          <View style={{ width: COL.taxRate, borderRight: BORDER }} />
          <View style={{ width: COL.taxAmt, borderRight: BORDER }} />
          <View style={{ width: COL.taxRate, borderRight: BORDER }} />
          <View style={{ width: COL.taxAmt, borderRight: BORDER }} />
          <View style={{ width: COL.taxRate, borderRight: BORDER }} />
          <View style={{ width: COL.taxAmt }} />
        </View>

        {/* Totals + Footer block (only on last page, never splits) */}
        <View
          wrap={false}
          style={{ borderLeft: BORDER, borderRight: BORDER, borderBottom: BORDER }}
        >
          {/* Totals Row */}
          <View style={styles.totalRow}>
            <View style={[styles.cell, { width: "38%" }]}>
              <Text style={styles.center}>Total</Text>
            </View>
            <View style={[styles.cell, { width: COL.hsn }]} />
            <View style={[styles.cell, { width: COL.qty }]}>
              <Text style={styles.center}>
                {formatNumberIN(quotation.total_qty)}
              </Text>
            </View>
            <View style={[styles.cell, { width: COL.gst }]} />
            <View style={[styles.cell, { width: COL.rate }]} />
            <View style={[styles.cell, { width: COL.total }]}>
              <Text style={styles.right}>
                {formatNumberIN(quotation.total_value)}
              </Text>
            </View>
            <View style={[styles.cell, { width: COL.taxable }]}>
              <Text style={styles.right}>
                {formatNumberIN(quotation.taxable_total)}
              </Text>
            </View>
            <View style={[styles.cell, { width: COL.taxRate }]} />
            <View style={[styles.cell, { width: COL.taxAmt }]}>
              <Text style={styles.right}>
                {isIntra ? formatNumberIN(quotation.cgst_total) : "-"}
              </Text>
            </View>
            <View style={[styles.cell, { width: COL.taxRate }]} />
            <View style={[styles.cell, { width: COL.taxAmt }]}>
              <Text style={styles.right}>
                {isIntra ? formatNumberIN(quotation.sgst_total) : "-"}
              </Text>
            </View>
            <View style={[styles.cell, { width: COL.taxRate }]} />
            <View style={[styles.cellLast, { width: COL.taxAmt }]}>
              <Text style={styles.right}>
                {!isIntra ? formatNumberIN(quotation.igst_total) : "-"}
              </Text>
            </View>
          </View>

          {/* Bottom Summary + Bank + Terms + Signatory */}
          <View style={styles.summaryBand}>
            <View style={styles.summaryLeft}>
              <View>
                <Text style={{ fontSize: 7.5 }}>In words:</Text>
                <Text style={[styles.boldText, { fontSize: 8, marginTop: 2, marginBottom: 6 }]}>
                  Grand Total : {quotation.amount_in_words}
                </Text>

                <Text style={styles.sectionUnderline}>BANK DETAILS</Text>
                <Text style={{ fontSize: 7 }}>
                  NAME: {quotation.bank_details.name}
                </Text>
                <Text style={{ fontSize: 7 }}>
                  BANK: {quotation.bank_details.bank}
                </Text>
                <Text style={{ fontSize: 7 }}>
                  ACCOUNT NO: {quotation.bank_details.account_no}
                </Text>
                <Text style={{ fontSize: 7, marginBottom: 4 }}>
                  IFSC: {quotation.bank_details.ifsc}
                </Text>

                <Text style={styles.sectionUnderline}>Terms &amp; Condition:</Text>
                {quotation.terms.map((t, idx) => (
                  <Text key={idx} style={{ fontSize: 6.8, marginBottom: 1 }}>
                    * {t}
                  </Text>
                ))}
              </View>
            </View>

            <View style={styles.summaryRight}>
              <View>
                <View style={styles.totalsLine}>
                  <Text>Total Amount Before Tax</Text>
                  <Text style={styles.boldText}>
                    {formatNumberIN(quotation.taxable_total)}
                  </Text>
                </View>
                <View style={styles.totalsLine}>
                  <Text>Add-CGST</Text>
                  <Text>
                    {isIntra ? formatNumberIN(quotation.cgst_total) : "-"}
                  </Text>
                </View>
                <View style={styles.totalsLine}>
                  <Text>Add-SGST / UTGST</Text>
                  <Text>
                    {isIntra ? formatNumberIN(quotation.sgst_total) : "-"}
                  </Text>
                </View>
                <View style={styles.totalsLine}>
                  <Text>Add-IGST</Text>
                  <Text>
                    {!isIntra ? formatNumberIN(quotation.igst_total) : "-"}
                  </Text>
                </View>
                <View style={styles.totalsLine}>
                  <Text>Total Tax</Text>
                  <Text style={styles.boldText}>
                    {formatNumberIN(quotation.total_tax)}
                  </Text>
                </View>
                <View style={styles.totalsLine}>
                  <Text>Round OFF</Text>
                  <Text>
                    {Number(quotation.round_off ?? 0) === 0
                      ? "-"
                      : `${
                          Number(quotation.round_off) > 0 ? "+" : ""
                        }${Number(quotation.round_off).toFixed(2)}`}
                  </Text>
                </View>
                <View style={styles.grandTotalLine}>
                  <Text>Grand Total</Text>
                  <Text>{formatNumberIN(quotation.grand_total)}</Text>
                </View>
              </View>

              <View style={styles.signatoryBlock}>
                <Text style={[styles.boldText, { fontSize: 7 }]}>
                  For {settings.company_name}
                </Text>
                {signatureDataUri ? (
                  // eslint-disable-next-line jsx-a11y/alt-text
                  <Image src={signatureDataUri} style={styles.signatureImage} />
                ) : (
                  <View style={{ height: 28 }} />
                )}
                <Text style={{ fontSize: 7 }}>Authorised Signatory</Text>
                {quotation.signatory_phone ? (
                  <Text style={{ fontSize: 6.8 }}>
                    {quotation.signatory_phone}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
