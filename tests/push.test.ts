import { describe, expect, it } from "vitest";
import { buildServicePushes } from "@/lib/push/service-alerts";
import { isPushServiceUrl } from "@/lib/push/subscription";

const alert = (customerId: string, title: string) => ({ customerId, title, body: "b" });

describe("buildServicePushes", () => {
  it("sends only the most urgent alert for a customer", () => {
    const out = buildServicePushes([
      alert("1", "Service due in 1 day"),
      alert("1", "Service due tomorrow"),
      alert("2", "Service overdue"),
    ]);
    expect(out.map((m) => m.title)).toEqual(["Service due tomorrow", "Service overdue"]);
  });

  it("combines a busy day into one alert", () => {
    const out = buildServicePushes(["1", "2", "3", "4"].map((id) => alert(id, `Due ${id}`)));
    expect(out).toHaveLength(1);
    expect(out[0].title).toBe("4 services need attention");
    expect(out[0].body).toBe("Due 1\nDue 2\nDue 3");
  });

  it("sends nothing when nothing is new", () => {
    expect(buildServicePushes([])).toEqual([]);
  });
});

describe("isPushServiceUrl", () => {
  it("accepts only real browser push services", () => {
    expect(isPushServiceUrl("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushServiceUrl("https://wns2-pn1p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isPushServiceUrl("https://evil.example/fcm.googleapis.com")).toBe(false);
    expect(isPushServiceUrl("http://169.254.169.254/latest")).toBe(false);
  });
});
