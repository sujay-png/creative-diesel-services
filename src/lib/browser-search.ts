import { createClient } from "@/lib/supabase/client";
import { cleanSearch } from "@/lib/search";
import type { Customer, Product } from "@/lib/types";

/**
 * Lookups that run straight from the browser to Supabase. Row-level security
 * applies exactly as on the server. This skips the hop through our own server,
 * and Server Actions also run one at a time, which made typing feel laggy.
 */

const CHUNK = 1000; // Supabase returns at most 1000 rows per request

export async function fetchAllCustomers(signal: AbortSignal): Promise<Customer[]> {
  const supabase = createClient();
  const all: Customer[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + CHUNK - 1)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as Customer[]));
    if (!data || data.length < CHUNK) return all;
  }
}

export async function searchProducts(
  query: string,
  signal: AbortSignal
): Promise<Product[]> {
  let req = createClient()
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("material_no", { ascending: true })
    .limit(25);
  const q = cleanSearch(query);
  if (q) req = req.or(`material_no.ilike.%${q}%,description.ilike.%${q}%`);
  const { data, error } = await req.abortSignal(signal);
  if (error) throw new Error(error.message);
  return (data ?? []) as Product[];
}
