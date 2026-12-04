# Meta WhatsApp Cloud API Templates

Submit these two templates in your **Meta WhatsApp Manager** before enabling WhatsApp sending in production. Once approved, set their exact names in `.env` / Vercel Environment Variables.

---

## 1. Service Due Reminder (`WHATSAPP_TEMPLATE_SERVICE_REMINDER`)

- **Category:** Utility
- **Language:** English (`en`)
- **Header:** None
- **Body:**
  > Reminder: Generator/Engine service is due for *{{1}}* (Engine Serial No: *{{2}}*, Site: *{{3}}*) on *{{4}}*. Please schedule the service at your earliest convenience. – Creative Diesel Services and Consultancy
- **Variables:**
  - `{{1}}` — Customer Name
  - `{{2}}` — Engine Serial No.
  - `{{3}}` — Site Location
  - `{{4}}` — Due Date (`dd-MMM-yyyy`)

---

## 2. Quotation Document (`WHATSAPP_TEMPLATE_QUOTATION`)

- **Category:** Utility
- **Language:** English (`en`)
- **Header:** **Document** (PDF)
- **Body:**
  > Dear {{1}}, please find attached quotation *{{2}}* for *{{3}}* from Creative Diesel Services and Consultancy. Thank you for your business.
- **Variables:**
  - Header document — Signed PDF URL + filename
  - `{{1}}` — Customer Name
  - `{{2}}` — Quotation Number (e.g. `CDSC:001/26-27`)
  - `{{3}}` — Grand Total (e.g. `₹9,429.00`)
