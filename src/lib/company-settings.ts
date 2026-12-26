import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanySettings } from "@/lib/types";

/**
 * Fetches the current authenticated user's company_settings row,
 * creating a default row on first access.
 */
export async function getOrCreateCompanySettings(
  supabase: SupabaseClient
): Promise<{ data: CompanySettings | null; userId: string | null; error?: string }> {
  // Local token check instead of a round trip to Supabase Auth; the database
  // still enforces row-level security on every query below.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return { data: null, userId: null, error: "Not authenticated" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("company_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError) {
    return { data: null, userId, error: fetchError.message };
  }

  if (existing) {
    return { data: existing as CompanySettings, userId };
  }

  const { data: created, error: insertError } = await supabase
    .from("company_settings")
    .insert({ user_id: userId })
    .select()
    .single();

  if (insertError) {
    return { data: null, userId, error: insertError.message };
  }

  return { data: created as CompanySettings, userId };
}
