import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QuotationDetailClient } from "@/components/quotations/quotation-detail-client";
import type { Quotation, QuotationSend } from "@/lib/types";

export default async function QuotationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ send?: string; print?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const [qtnRes, sendsRes] = await Promise.all([
    supabase.from("quotations").select("*").eq("id", id).single(),
    supabase
      .from("quotation_sends")
      .select("*")
      .eq("quotation_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (qtnRes.error || !qtnRes.data) {
    notFound();
  }

  return (
    <QuotationDetailClient
      quotation={qtnRes.data as Quotation}
      sends={(sendsRes.data ?? []) as QuotationSend[]}
      openSendInitially={sp.send === "1"}
      printInitially={sp.print === "1"}
    />
  );
}
