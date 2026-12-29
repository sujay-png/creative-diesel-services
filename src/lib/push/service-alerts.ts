import type { PushMessage } from "./send";

export interface ServiceAlert {
  customerId: string;
  title: string;
  body: string;
}

const MAX_SEPARATE = 3;

/**
 * What to push for one day's new notifications, oldest rule first. One customer
 * can match several rules on the same day (15, 2 and 1 days), so only the last
 * and most urgent is sent; a busy day becomes a single alert.
 */
export function buildServicePushes(alerts: ServiceAlert[]): PushMessage[] {
  const latest = [...new Map(alerts.map((a) => [a.customerId, a])).values()];
  if (latest.length > MAX_SEPARATE) {
    return [
      {
        title: `${latest.length} services need attention`,
        body: latest.slice(0, MAX_SEPARATE).map((a) => a.title).join("\n"),
        url: "/service",
        tag: "service-summary",
      },
    ];
  }
  return latest.map((a) => ({
    title: a.title,
    body: a.body,
    url: "/service",
    tag: `service-${a.customerId}`,
  }));
}
