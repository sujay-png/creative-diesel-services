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
  const typeFilter = sp.type ?? "all";

  const supabase = await createClient();
  let dbQuery = supabase
    .from("customers")
    .select("*")
    .order("name", { ascending: true });

  if (query) {
    dbQuery = dbQuery.or(
      `name.ilike.%${query}%,engine_serial_no.ilike.%${query}%,contact_number.ilike.%${query}%`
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
