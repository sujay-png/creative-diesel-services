import { createClient } from "@/lib/supabase/server";
import { QuotationsClient } from "@/components/quotations/quotations-client";
import type { Quotation } from "@/lib/types";

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const dateFrom = sp.from ?? "";
  const dateTo = sp.to ?? "";

  const supabase = await createClient();
  let dbQuery = supabase
    .from("quotations")
    .select("*")
    .order("seq", { ascending: false });

  if (dateFrom) dbQuery = dbQuery.gte("qtn_date", dateFrom);
  if (dateTo) dbQuery = dbQuery.lte("qtn_date", dateTo);

  const { data } = await dbQuery;
  let rows = (data ?? []) as Quotation[];

  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter((r) => {
      const hay = `${r.qtn_no} ${r.customer_snapshot?.name ?? ""} ${
        r.customer_snapshot?.engine_serial_no ?? ""
      } ${r.service_type}`.toLowerCase();
      return hay.includes(q);
    });
  }

  return (
    <QuotationsClient
      quotations={rows}
      query={query}
      dateFrom={dateFrom}
      dateTo={dateTo}
    />
  );
}
