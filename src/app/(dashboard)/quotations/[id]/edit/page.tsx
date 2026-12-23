import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrCreateCompanySettings } from "@/lib/company-settings";
import { QuotationForm } from "@/components/quotations/quotation-form";
import type {
  CompanySettings,
  Customer,
  Product,
  Quotation,
  QuotationItem,
  ServiceType,
} from "@/lib/types";

export default async function EditQuotationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [qtnRes, itemsRes, settingsRes, stRes, custRes, prodRes] =
    await Promise.all([
      supabase.from("quotations").select("*").eq("id", id).single(),
      supabase
        .from("quotation_items")
        .select("*")
        .eq("quotation_id", id)
        .order("sr_no", { ascending: true }),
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
    ]);

  if (qtnRes.error || !qtnRes.data || !settingsRes.data) {
    notFound();
  }

  return (
    <QuotationForm
      settings={settingsRes.data as CompanySettings}
      serviceTypes={(stRes.data ?? []) as ServiceType[]}
      initialCustomers={(custRes.data ?? []) as Customer[]}
      initialProducts={(prodRes.data ?? []) as Product[]}
      existingQuotation={qtnRes.data as Quotation}
      existingItems={(itemsRes.data ?? []) as QuotationItem[]}
    />
  );
}
