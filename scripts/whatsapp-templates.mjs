// WhatsApp message templates at Meta.
//   npm run whatsapp:templates            show which are approved
//   npm run whatsapp:templates -- submit  submit missing or changed ones for review
import {
  QUOTATION_EXAMPLE,
  QUOTATION_MESSAGES,
  SERVICE_REMINDER,
} from "../src/lib/message-templates.ts";

const token = process.env.WHATSAPP_ACCESS_TOKEN;
const waba = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
const version = process.env.WHATSAPP_API_VERSION || "v21.0";
const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en";
if (!token || !waba) {
  console.error("Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_BUSINESS_ACCOUNT_ID in .env first.");
  process.exit(1);
}

async function api(path, init = {}) {
  const res = await fetch(`https://graph.facebook.com/${version}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json();
  if (!res.ok) {
    const e = json.error ?? {};
    throw new Error(e.error_user_msg ?? e.message ?? `HTTP ${res.status}`);
  }
  return json;
}

/** Meta reviews document templates against a sample file: a one-page blank PDF. */
async function uploadSamplePdf() {
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]>>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj${o}endobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 4\n0000000000 65535 f \n${offsets
    .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer<</Size 4/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;

  const { data } = await api(`debug_token?input_token=${encodeURIComponent(token)}`);
  const session = await api(
    `${data.app_id}/uploads?file_name=quotation.pdf&file_length=${pdf.length}&file_type=application/pdf`,
    { method: "POST" }
  );
  const upload = await api(session.id, {
    method: "POST",
    headers: { Authorization: `OAuth ${token}`, file_offset: "0" },
    body: pdf,
  });
  return upload.h;
}

const wanted = [
  ...Object.values(QUOTATION_MESSAGES).map((m) => ({
    name: m.whatsappTemplate,
    components: (sample) => [
      { type: "HEADER", format: "DOCUMENT", example: { header_handle: [sample] } },
      { type: "BODY", text: m.body, example: { body_text: [[...QUOTATION_EXAMPLE]] } },
    ],
  })),
  {
    name: process.env.WHATSAPP_TEMPLATE_SERVICE_REMINDER || SERVICE_REMINDER.whatsappTemplate,
    components: () => [
      {
        type: "BODY",
        text: SERVICE_REMINDER.body,
        example: { body_text: [[...SERVICE_REMINDER.example]] },
      },
    ],
  },
];

const { data: existing } = await api(
  `${waba}/message_templates?fields=id,name,status,language,category,rejected_reason,components&limit=200`
);
const missing = [];
const changed = [];
const bodyOf = (components) => components.find((c) => c.type === "BODY")?.text.trim();
for (const t of wanted) {
  const found = existing.find((e) => e.name === t.name && e.language === language);
  const differs = found && bodyOf(found.components) !== bodyOf(t.components(""));
  console.log(
    `${t.name}: ${found ? `${found.status} (${found.category})` : "not submitted"}${
      found?.status === "REJECTED" ? ` - ${found.rejected_reason}` : ""
    }${differs ? " - text changed here, not at Meta" : ""}`
  );
  if (!found) missing.push(t);
  else if (differs) changed.push({ ...t, id: found.id });
}

if (missing.length + changed.length === 0) {
  console.log("\nEverything matches Meta.");
} else if (process.argv[2] === "submit") {
  const needsPdf = [...missing, ...changed].some((t) => t.components("")[0].type === "HEADER");
  const sample = needsPdf ? await uploadSamplePdf() : "";
  // Edit rather than delete: Meta blocks a deleted name for about 30 days.
  for (const t of changed) {
    await api(t.id, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ components: t.components(sample) }),
    });
    console.log(`edited ${t.name}, sent for review again`);
  }
  for (const t of missing) {
    const res = await api(`${waba}/message_templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: t.name,
        language,
        category: "UTILITY",
        components: t.components(sample),
      }),
    });
    console.log(`submitted ${t.name}: ${res.status} (${res.category ?? "UTILITY"})`);
  }
} else {
  console.log("\nTo submit them: npm run whatsapp:templates -- submit");
}
