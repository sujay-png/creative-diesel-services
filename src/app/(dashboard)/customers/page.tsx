import { cleanSearch } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "@/components/customers/customers-client";
import type { Customer } from "@/lib/types";

const PAGE_SIZE = 50;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const safe = cleanSearch(query);
  const typeFilter = sp.type ?? "all";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);

  const supabase = await createClient();
  let dbQuery = supabase
    .from("customers")
    .select("*", { count: "exact" })
    .order("name", { ascending: true });

  if (safe) {
    dbQuery = dbQuery.or(
      `name.ilike.%${safe}%,engine_serial_no.ilike.%${safe}%,contact_number.ilike.%${safe}%`
    );
  }
  if (typeFilter === "individual" || typeFilter === "company") {
    dbQuery = dbQuery.eq("customer_type", typeFilter);
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, count } = await dbQuery.range(from, from + PAGE_SIZE - 1);

  return (
    <CustomersClient
      customers={(data ?? []) as Customer[]}
      totalCount={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      query={query}
      typeFilter={typeFilter}
    />
  );
}
