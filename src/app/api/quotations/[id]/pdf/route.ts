import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { QuotationPdf } from "@/components/pdf/QuotationPdf";
import {
  getSignatureDataUri,
  sanitizeQtnFilename,
  uploadQuotationPdf,
} from "@/lib/storage";
import type {
  CompanySettings,
  Quotation,
  QuotationItem,
} from "@/lib/types";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [qtnRes, itemsRes, settingsRes] = await Promise.all([
    supabase.from("quotations").select("*").eq("id", id).single(),
    supabase
      .from("quotation_items")
      .select("*")
      .eq("quotation_id", id)
      .order("sr_no", { ascending: true }),
    supabase.from("company_settings").select("*").eq("id", 1).single(),
  ]);

  if (qtnRes.error || !qtnRes.data || !settingsRes.data) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const quotation = qtnRes.data as Quotation;
  const items = (itemsRes.data ?? []) as QuotationItem[];
  const settings = settingsRes.data as CompanySettings;

  const signatureDataUri = await getSignatureDataUri(settings.signature_path);

  const buffer = await renderToBuffer(
    React.createElement(QuotationPdf, {
      quotation,
      items,
      settings,
      signatureDataUri,
    }) as unknown as React.ReactElement<DocumentProps>
  );

  const pdfPath = await uploadQuotationPdf(quotation.qtn_no, buffer);
  if (pdfPath && pdfPath !== quotation.pdf_path) {
    await supabase
      .from("quotations")
      .update({ pdf_path: pdfPath })
      .eq("id", quotation.id);
  }

  const safeFilename = `${sanitizeQtnFilename(quotation.qtn_no)}.pdf`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFilename}"`,
      "Cache-Control": "no-store",
    },
  });
}
