import { createClient } from "@/lib/supabase/server";
import { getOrCreateCompanySettings } from "@/lib/company-settings";
import { QuotationForm } from "@/components/quotations/quotation-form";
import type {
  CompanySettings,
  Customer,
  Product,
  ServiceType,
} from "@/lib/types";

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ engine?: string }>;
}) {
  const sp = await searchParams;
  const engine = (sp.engine ?? "").trim();

  const supabase = await createClient();

  const [settingsRes, stRes, custRes, prodRes, prefillRes] = await Promise.all([
    getOrCreateCompanySettings(supabase),
    supabase
      .from("service_types")
      .select("*")
      .order("is_system", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("customers")
      .select("*")
      .order("name", { ascending: true })
      .limit(20),
    supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("material_no", { ascending: true })
      .limit(25),
    engine
      ? supabase
          .from("customers")
          .select("*")
          .eq("engine_serial_no", engine)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (!settingsRes.data) {
    return (
      <p className="text-sm text-destructive">
        Company settings not found. Run database migrations first.
      </p>
    );
  }

  return (
    <QuotationForm
      settings={settingsRes.data as CompanySettings}
      serviceTypes={(stRes.data ?? []) as ServiceType[]}
      initialCustomers={(custRes.data ?? []) as Customer[]}
      initialProducts={(prodRes.data ?? []) as Product[]}
      prefillCustomer={(prefillRes.data ?? null) as Customer | null}
    />
  );
}
