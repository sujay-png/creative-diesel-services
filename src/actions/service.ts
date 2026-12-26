"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const markServicedSchema = z.object({
  customer_id: z.string().uuid(),
  service_date: z.string().min(1, "Service date is required"),
  service_type: z.string().trim().min(1, "Service type is required"),
  notes: z.string().trim().optional().nullable(),
  next_service_date: z.string().min(1, "Next service date is required"),
});

export type MarkServicedInput = z.infer<typeof markServicedSchema>;

export async function markAsServiced(
  input: MarkServicedInput
): Promise<ActionResult> {
  const parsed = markServicedSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid service data",
    };
  }

  const supabase = await createClient();
  const { customer_id, service_date, service_type, notes, next_service_date } =
    parsed.data;

  // Only the user's own customers are visible here, so this is the ownership check.
  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", customer_id)
    .maybeSingle();
  if (!customer) {
    return { ok: false, error: "Customer not found" };
  }

  const { error: logErr } = await supabase.from("service_logs").insert({
    customer_id,
    service_date,
    service_type,
    notes: notes || null,
    next_service_date,
  });

  if (logErr) {
    return { ok: false, error: logErr.message };
  }

  const { error: custErr } = await supabase
    .from("customers")
    .update({ next_service_date })
    .eq("id", customer_id);

  if (custErr) {
    return { ok: false, error: custErr.message };
  }

  revalidatePath("/service");
  revalidatePath("/customers");
  return { ok: true };
}
