import { cleanSearch } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";
import { ProductsClient } from "@/components/products/products-client";
import type { Product } from "@/lib/types";

const PAGE_SIZE = 25;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; active?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const safe = cleanSearch(query);
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const activeFilter = sp.active ?? "all";

  const supabase = await createClient();
  let dbQuery = supabase
    .from("products")
    .select("*", { count: "exact" })
    .order("material_no", { ascending: true });

  if (safe) {
    dbQuery = dbQuery.or(
      `material_no.ilike.%${safe}%,description.ilike.%${safe}%`
    );
  }
  if (activeFilter === "true") {
    dbQuery = dbQuery.eq("is_active", true);
  } else if (activeFilter === "false") {
    dbQuery = dbQuery.eq("is_active", false);
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const { data, count } = await dbQuery.range(from, to);

  return (
    <ProductsClient
      products={(data ?? []) as Product[]}
      totalCount={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      query={query}
      activeFilter={activeFilter}
    />
  );
}
