import { cleanSearch } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "@/components/customers/customers-client";
import type { Customer } from "@/lib/types";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const safe = cleanSearch(query);
  const typeFilter = sp.type ?? "all";

  const supabase = await createClient();
  let dbQuery = supabase
    .from("customers")
    .select("*")
    .order("name", { ascending: true });

  if (safe) {
    dbQuery = dbQuery.or(
      `name.ilike.%${safe}%,engine_serial_no.ilike.%${safe}%,contact_number.ilike.%${safe}%`
    );
  }
  if (typeFilter === "individual" || typeFilter === "company") {
    dbQuery = dbQuery.eq("customer_type", typeFilter);
  }

  const { data } = await dbQuery;

  return (
    <CustomersClient
      customers={(data ?? []) as Customer[]}
      query={query}
      typeFilter={typeFilter}
    />
  );
}
