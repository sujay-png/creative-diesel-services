import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";

export interface PushMessage {
  title: string;
  body: string;
  /** Page to open when the alert is clicked. */
  url: string;
  /** A newer alert with the same tag replaces the older one. */
  tag?: string;
}

interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const DAY_SECONDS = 24 * 60 * 60;

/** Never throws: an alert must not break the job that triggered it. */
export async function sendToDevices(
  admin: SupabaseClient,
  devices: Device[],
  message: PushMessage
): Promise<number> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return 0;

  const expired: string[] = [];
  const results = await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
          vapidDetails: { subject: "https://admin.creativediesel.in", publicKey, privateKey },
          TTL: DAY_SECONDS,
          urgency: "high",
          timeout: 10_000,
        });
        return true;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // The app was removed or alerts were turned off in the browser.
        if (status === 404 || status === 410) expired.push(endpoint);
        else console.warn("[push] send failed:", status ?? (err as Error).message);
        return false;
      }
    })
  );

  if (expired.length > 0) {
    await admin.from("push_subscriptions").delete().in("endpoint", expired);
  }
  return results.filter(Boolean).length;
}

/** Returns how many alerts were accepted across the user's devices. */
export async function sendPush(
  admin: SupabaseClient,
  userId: string,
  messages: PushMessage[]
): Promise<number> {
  if (messages.length === 0) return 0;
  const { data, error } = await admin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    console.warn("[push] could not read devices:", error.message);
    return 0;
  }
  const sent = await Promise.all(
    messages.map((m) => sendToDevices(admin, (data ?? []) as Device[], m))
  );
  return sent.reduce((a, b) => a + b, 0);
}
