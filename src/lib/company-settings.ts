import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanySettings } from "@/lib/types";

/**
 * Fetches the current authenticated user's company_settings row,
 * creating a default row on first access.
 */
export async function getOrCreateCompanySettings(
  supabase: SupabaseClient
): Promise<{ data: CompanySettings | null; userId: string | null; error?: string }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { data: null, userId: null, error: "Not authenticated" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("company_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    return { data: null, userId: user.id, error: fetchError.message };
  }

  if (existing) {
    return { data: existing as CompanySettings, userId: user.id };
  }

  const { data: created, error: insertError } = await supabase
    .from("company_settings")
    .insert({ user_id: user.id })
    .select()
    .single();

  if (insertError) {
    return { data: null, userId: user.id, error: insertError.message };
  }

  return { data: created as CompanySettings, userId: user.id };
}
