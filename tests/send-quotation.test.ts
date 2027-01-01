import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OFFICE_COPY, QUOTATION_MESSAGES, quotationMessage, WARRANTY_TYPES } from "../src/lib/message-templates";
import { cleanRecipients, normalizeEmail, normalizePhone, splitEmails } from "../src/lib/recipients";
import { customerSchema } from "../src/lib/validators/customer";

vi.mock("server-only", () => ({}));
const { sendWhatsAppQuotation } = await import("../src/lib/whatsapp");

describe("recipients", () => {
  it("pre-fills client and office without repeats", () => {
    expect(cleanRecipients(["98765 43210", ...OFFICE_COPY.phones], normalizePhone).valid).toEqual([
      "+919876543210",
      "+919742294148",
      "+919742294150",
    ]);
    expect(cleanRecipients(["09742294150", null, ...OFFICE_COPY.phones], normalizePhone).valid).toEqual([
      "+919742294150",
      "+919742294148",
    ]);
    expect(cleanRecipients(["CreativeDiesel@Gmail.com", OFFICE_COPY.email], normalizeEmail).valid).toEqual([
      "creativediesel@gmail.com",
    ]);
  });
  it("keeps several emails for one customer", () => {
    expect(splitEmails("a@x.com, b@y.com;c@z.com")).toEqual(["a@x.com", "b@y.com", "c@z.com"]);
    expect(splitEmails(null)).toEqual([]);
    const valid = (email: string | null) =>
      customerSchema.safeParse({ name: "A", customer_type: "company", engine_serial_no: "E1", email }).success;
    expect([null, "", "a@x.com", "a@x.com, b@y.com"].map(valid)).toEqual([true, true, true, true]);
    expect(valid("a@x.com, wrong")).toBe(false);
  });
  it("reports what it can't read", () => {
    expect(cleanRecipients(["12345", "+971501234567"], normalizePhone)).toEqual({
      valid: ["+971501234567"],
      invalid: ["12345"],
    });
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizeEmail("a@b.com, c@d.com")).toBeNull();
  });
});

describe("message templates fit Meta's rules", () => {
  it.each(Object.values(QUOTATION_MESSAGES))("$whatsappTemplate", (m) => {
    expect(m.whatsappTemplate).toMatch(/^[a-z0-9_]+$/);
    expect(m.body.length).toBeLessThanOrEqual(1024 - 60);
    expect(m.body.match(/\{\{\d\}\}/g)).toEqual(["{{1}}", "{{2}}"]);
    expect(m.body).not.toMatch(/\n{3,}|\t| {5,}/);
  });
});

describe("under-warranty messages", () => {
  it("name the right labour-free service and nothing else differs", () => {
    const base = QUOTATION_MESSAGES.under_warranty.body;
    for (const n of ["1st", "2nd", "3rd"] as const) {
      expect(QUOTATION_MESSAGES[`under_warranty_${n}`].body).toBe(
        base.replace("due for warranty", `due for ${n} warranty`)
      );
    }
    expect(new Set(Object.values(QUOTATION_MESSAGES).map((m) => m.whatsappTemplate)).size).toBe(5);
  });
});

describe("greeting", () => {
  it.each(WARRANTY_TYPES)("is Dear Sir/Madam, with the quotation number: %s", (type) => {
    const text = quotationMessage(type, "CDSC:005/26-27");
    expect(text).toMatch(/^Dear Sir\/Madam,\n/);
    expect(text).toContain("attached quotation CDSC:005/26-27");
    expect(text).not.toContain("{{");
  });
});

describe("sendWhatsAppQuotation", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "1");
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "t");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  const send = (to: string) =>
    sendWhatsAppQuotation({ to, warranty: "under_warranty", qtnNo: "CDSC:005/26-27", documentUrl: "https://x/q.pdf", filename: "q.pdf" });

  it("adds the country code and uses the chosen template with the PDF", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: "m1" }] })));
    expect(await send("9742294150")).toEqual({ ok: true, providerId: "m1" });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.to).toBe("919742294150");
    expect(body.template.name).toBe("quotation_under_warranty");
    expect(body.template.components).toHaveLength(2);
    expect(body.template.components[1].parameters).toEqual([
      { type: "text", text: "Sir/Madam" },
      { type: "text", text: "CDSC:005/26-27" },
    ]);
    expect(body.template.components[0].parameters[0].document).toEqual({ link: "https://x/q.pdf", filename: "q.pdf" });
  });
  it("explains an unapproved template and never calls Meta for a bad number", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { code: 132001, message: "x" } }), { status: 404 }));
    expect((await send("9742294150")).error).toMatch(/isn't approved/);
    fetchMock.mockClear();
    expect((await send("123")).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
