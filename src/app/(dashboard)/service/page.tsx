import { createClient } from "@/lib/supabase/server";
import { ServiceClient } from "@/components/service/service-client";
import type { Customer, ServiceType } from "@/lib/types";

export default async function ServicePage() {
  const supabase = await createClient();

  const [custRes, stRes] = await Promise.all([
    supabase
      .from("customers")
      .select("*")
      .not("next_service_date", "is", null)
      .order("next_service_date", { ascending: true }),
    supabase.from("service_types").select("*").order("name", { ascending: true }),
  ]);

  return (
    <ServiceClient
      customers={(custRes.data ?? []) as Customer[]}
      serviceTypes={(stRes.data ?? []) as ServiceType[]}
    />
  );
}
