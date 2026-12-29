import { NextResponse } from "next/server";
import { sendToDevices } from "@/lib/push/send";
import { endpointSchema, subscriptionSchema } from "@/lib/push/subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Enough for several phones and computers; the oldest is dropped after that. */
const MAX_DEVICES = 10;

async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

/** Turn alerts on for this browser, for whoever is signed in. */
export async function POST(request: Request) {
  const userId = await signedInUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });

  const admin = createAdminClient();
  const device = {
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  };
  const { error } = await admin
    .from("push_subscriptions")
    .upsert(
      { user_id: userId, ...device, created_at: new Date().toISOString() },
      { onConflict: "endpoint" }
    );
  if (error) {
    console.error("[push] saving device failed:", error.message);
    return NextResponse.json({ error: "Could not turn on alerts" }, { status: 500 });
  }

  const { data: older } = await admin
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(MAX_DEVICES, MAX_DEVICES + 50);
  if (older?.length) {
    await admin.from("push_subscriptions").delete().in("id", older.map((d) => d.id));
  }

  // Shows right away that alerts reach this device.
  await sendToDevices(admin, [device], {
    title: "Alerts are on",
    body: "You'll be told here when a service is due.",
    url: "/service",
    tag: "alerts-on",
  });
  return NextResponse.json({ success: true });
}

/** Turn alerts off for this browser. */
export async function DELETE(request: Request) {
  const userId = await signedInUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const endpoint = endpointSchema.safeParse(body?.endpoint);
  if (!endpoint.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });

  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", endpoint.data);
  if (error) {
    console.error("[push] removing device failed:", error.message);
    return NextResponse.json({ error: "Could not turn off alerts" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
