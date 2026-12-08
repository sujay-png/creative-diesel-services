import { cleanSearch } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { QuotationsClient } from "@/components/quotations/quotations-client";
import type { QuotationListItem } from "@/lib/types";

const PAGE_SIZE = 50;

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; from?: string; to?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const dateFrom = sp.from ?? "";
  const dateTo = sp.to ?? "";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const safe = cleanSearch(query);

  const supabase = await createClient();
  let dbQuery = supabase
    .from("quotations")
    // Only list columns: skips bank details, terms and totals breakdown per row.
    .select("id,qtn_no,qtn_date,service_type,grand_total,status,customer_snapshot", {
      count: "exact",
    })
    .order("seq", { ascending: false });

  if (dateFrom) dbQuery = dbQuery.gte("qtn_date", dateFrom);
  if (dateTo) dbQuery = dbQuery.lte("qtn_date", dateTo);
  // Search in the database (was: load every quotation, then filter in JS).
  if (safe) {
    dbQuery = dbQuery.or(
      [
        `qtn_no.ilike.%${safe}%`,
        `service_type.ilike.%${safe}%`,
        `customer_snapshot->>name.ilike.%${safe}%`,
        `customer_snapshot->>engine_serial_no.ilike.%${safe}%`,
      ].join(",")
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, count } = await dbQuery.range(from, from + PAGE_SIZE - 1);

  return (
    <QuotationsClient
      quotations={(data ?? []) as QuotationListItem[]}
      totalCount={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      query={query}
      dateFrom={dateFrom}
      dateTo={dateTo}
    />
  );
}
