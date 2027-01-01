"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  customerSchema,
  type CustomerFormValues,
} from "@/lib/validators/customer";
import { normalizeIndianPhone } from "@/lib/phone";
import { cleanRecipients, normalizeEmail, splitEmails } from "@/lib/recipients";
import type {
  ActionResult,
  Customer,
  Quotation,
  ServiceLog,
} from "@/lib/types";

function toDbPayload(data: CustomerFormValues) {
  return {
    name: data.name,
    customer_type: data.customer_type,
    address: data.address || null,
    engine_serial_no: data.engine_serial_no,
    engine_model: data.engine_model || null,
    site_location: data.site_location || null,
    contact_person: data.contact_person || null,
    contact_number: data.contact_number
      ? normalizeIndianPhone(data.contact_number)
      : null,
    email: cleanRecipients(splitEmails(data.email), normalizeEmail).valid.join(", ") || null,
    gstin: data.gstin ? data.gstin.toUpperCase() : null,
    commissioning_date: data.commissioning_date || null,
    next_service_date: data.next_service_date || null,
  };
}

export async function createCustomer(
  values: CustomerFormValues
): Promise<ActionResult<Customer>> {
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer data",
    };
  }

  const supabase = await createClient();
  const payload = toDbPayload(parsed.data);

  const { data, error } = await supabase
    .from("customers")
    .insert(payload)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Engine Serial No "${payload.engine_serial_no}" is already registered.`,
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath("/service");
  return { ok: true, data: data as Customer };
}

export async function updateCustomer(
  id: string,
  values: CustomerFormValues
): Promise<ActionResult<Customer>> {
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer data",
    };
  }

  const supabase = await createClient();
  const payload = toDbPayload(parsed.data);

  const { data, error } = await supabase
    .from("customers")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `Engine Serial No "${payload.engine_serial_no}" is already registered.`,
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath("/service");
  return { ok: true, data: data as Customer };
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("customers").delete().eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath("/service");
  return { ok: true };
}

export async function getCustomerDetails(customerId: string): Promise<
  ActionResult<{
    customer: Customer;
    serviceLogs: ServiceLog[];
    quotations: Pick<
      Quotation,
      "id" | "qtn_no" | "qtn_date" | "service_type" | "grand_total" | "status"
    >[];
  }>
> {
  const supabase = await createClient();

  const [custRes, logsRes, qtnRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", customerId).single(),
    supabase
      .from("service_logs")
      .select("*")
      .eq("customer_id", customerId)
      .order("service_date", { ascending: false }),
    supabase
      .from("quotations")
      .select("id, qtn_no, qtn_date, service_type, grand_total, status")
      .eq("customer_id", customerId)
      .order("qtn_date", { ascending: false }),
  ]);

  if (custRes.error) {
    return { ok: false, error: custRes.error.message };
  }

  return {
    ok: true,
    data: {
      customer: custRes.data as Customer,
      serviceLogs: (logsRes.data ?? []) as ServiceLog[],
      quotations: (qtnRes.data ?? []) as Pick<
        Quotation,
        "id" | "qtn_no" | "qtn_date" | "service_type" | "grand_total" | "status"
      >[],
    },
  };
}
