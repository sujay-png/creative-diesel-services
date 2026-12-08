# Creative Diesel — Admin Dashboard: Build Plan & Requirements

> Execution spec for an implementing agent. Read fully once, then build phase by phase (§12).
> Reference files in this folder: `quotation-reference/image.png` (the quotation layout to reproduce), `product-csv/*.csv` (product import — see §8.3 warning).

---

## 1. Summary

Single-admin web dashboard for **Creative Diesel Services and Consultancy** (Mangalore, Karnataka) to manage generator/engine customers, service schedules, GST quotations and a product catalogue.

4 tabs: **Customers · Service · Quotations · Products** (+ a Settings dialog behind a gear icon, + notification bell).

## 2. Tech stack (fixed)

| Concern | Choice |
|---|---|
| Framework | Next.js 15 (App Router, TypeScript, Server Actions) |
| UI | Tailwind CSS v4 + shadcn/ui (Dialog, AlertDialog, Table, Form, Combobox/Command, Tabs, Sonner toasts) |
| Tables | TanStack Table (sort, filter, paginate) |
| Forms/validation | react-hook-form + zod (shared schemas client/server) |
| DB / Auth / Storage | Supabase (Postgres, Auth email+password, Storage) via `@supabase/ssr` |
| PDF | `@react-pdf/renderer` — server-side, one component used for Print, Email and WhatsApp |
| WhatsApp | Meta WhatsApp Cloud API (Graph API) |
| Email | Resend (PDF as attachment) |
| Scheduling | Vercel Cron → `/api/cron/service-reminders` (daily) |
| Hosting | Vercel |
| Dates | date-fns, timezone `Asia/Kolkata` everywhere |

## 3. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # server only (cron, storage signed URLs)
ADMIN_EMAIL=                        # the one allowed login
WHATSAPP_PHONE_NUMBER_ID=           # user adds later
WHATSAPP_ACCESS_TOKEN=              # user adds later
WHATSAPP_API_VERSION=v21.0
WHATSAPP_TEMPLATE_SERVICE_REMINDER= # approved template name
WHATSAPP_TEMPLATE_QUOTATION=        # approved template name (document header)
RESEND_API_KEY=
RESEND_FROM="Creative Diesel <quotes@yourdomain>"
CRON_SECRET=
```

All integrations must **degrade gracefully**: if WhatsApp/Resend env vars are missing, the action shows a toast "WhatsApp not configured" and logs, never crashes.

## 4. Auth & security

- Admin account is created manually in Supabase dashboard. **Disable public sign-ups** in Supabase Auth settings.
- `/login` page (email + password). `middleware.ts` refreshes session and redirects unauthenticated users to `/login`.
- RLS enabled on every table. Policy for all tables: `to authenticated using (auth.jwt()->>'email' = current_setting('app.admin_email', true))` — or simpler: `using (auth.role() = 'authenticated')` since sign-ups are disabled. Use the simpler one + disabled sign-ups.
- Storage bucket `quotations` (private) for PDFs, `branding` (private) for signature image. Serve via signed URLs.
- Cron route checks `Authorization: Bearer ${CRON_SECRET}` and uses the service-role client.

## 5. Theme

Use CSS variables (shadcn convention) with `next-themes` toggle (light/dark/system).

| Token | Light | Dark |
|---|---|---|
| `--background` | `#ffffff` | `#05081c` |
| `--card` / sidebar | `#f5f8fc` | `#0a1030` |
| `--foreground` | `#0b1324` | `#e6ecf7` |
| `--muted-foreground` | `#5b6b82` | `#8d9bb5` |
| `--border` | `#e2e8f0` | `#1a2347` |
| `--primary` (active tab, buttons) | `#023e8a` | `#0353a4` |
| `--primary-foreground` | `#ffffff` | `#ffffff` |
| `--accent` (hover bg) | `#e6eef9` | `#0d1a45` |
| `--ring` / links in dark | `#0077b6` | `#48cae4` |
| `--destructive` | `#dc2626` | `#ef4444` |

Active tab = `--primary` bg + white text. Hover = `--accent`. (Pure `#023e8a` is too low-contrast on `#05081c`, hence `#0353a4` in dark.)
Quotation PDF is always black-on-white regardless of theme.

## 6. Layout

- Left sidebar (collapsible; bottom sheet/drawer on mobile) with the 4 tabs, gear icon (Settings), theme toggle, logout.
- Top bar: page title, global notification bell (unread count).
- Routes: `/customers`, `/service`, `/quotations`, `/quotations/new`, `/quotations/[id]`, `/quotations/[id]/edit`, `/products`, `/products/import`, `/login`. `/` → redirect `/customers`.

### Confirmation rule (applies everywhere)
- **Delete** → shadcn `AlertDialog` ("Delete customer X? This cannot be undone.").
- **Save edit** → `AlertDialog` confirm ("Save changes to X?").
- **Send quotation** → confirm dialog showing recipient phone + email.
- View = read-only Dialog/Sheet. Create = Dialog with form (no extra confirm).

---

## 7. Database schema (Supabase / Postgres)

Put in `supabase/migrations/0001_init.sql`.

```sql
create extension if not exists pg_trgm;

-- ---------- settings (singleton row id=1) ----------
create table company_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'CREATIVE DIESEL SERVICES AND CONSULTANCY',
  address_lines text[] not null default array[
    'GROUND FLOOR, D. NO. 3-25E, NANDA GOKULA,',
    'NEKKILA GUDDA ROAD, MALEMAR DEREBAIL, MANGALORE-575006'],
  phone text default '9742294148',
  email text default 'CREATIVEDIESEL@GMAIL.COM',
  gstin text not null default '29AIDPB1600L1ZN',
  pan text default 'AIDPB1600L',
  state_code char(2) not null default '29',          -- Karnataka
  magiec_code text not null default 'EBU47816',      -- static on every quotation
  bank_details jsonb not null default '{"name":"CREATIVE DIESEL SERVICES AND CONSULTANCY","bank":"INDIAN OVERSEAS BANK - DEREBAIL BRANCH, MANGALORE-575008","account_no":"176902000000048","ifsc":"IOBA0001769"}',
  terms text[] not null default array[
    'Completion Of Work: With in Three Days after receiving Purchase Order',
    'Payment: 100% Advance along with Purchase Order',
    'If any extra parts or work required while carrying out Job will be done after getting necessary approval from you.',
    'Qtn Validity Only 15 Days'],
  signatory_phone text,                 -- user provides later; shown under "Authorised Signatory"
  signature_path text,                  -- storage path in 'branding' bucket
  reminder_whatsapp_numbers text[] default '{}',  -- admin/owner numbers for reminders
  remind_customer_on_whatsapp boolean default false,
  updated_at timestamptz default now()
);
insert into company_settings (id) values (1);

-- ---------- customers ----------
create type customer_type as enum ('individual','company');
create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  customer_type customer_type not null default 'individual',
  address text,
  engine_serial_no text not null unique,     -- lookup key in quotations
  engine_model text,
  site_location text,
  contact_person text,
  contact_number text,                       -- store E.164 e.g. +919xxxxxxxxx
  email text,
  gstin text,                                -- 15 chars, optional; first 2 digits = state code
  commissioning_date date,
  next_service_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index on customers (next_service_date);
create index customers_search on customers using gin ((name || ' ' || engine_serial_no) gin_trgm_ops);

-- ---------- service history ----------
create table service_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  service_date date not null,
  service_type text,
  notes text,
  next_service_date date,                    -- value set after this service
  quotation_id uuid,                         -- optional link
  created_at timestamptz default now()
);

-- ---------- service types (dropdown, user-extendable) ----------
create table service_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_system boolean default false,           -- 'OIL SERVICE' cannot be deleted
  created_at timestamptz default now()
);
insert into service_types (name, is_system) values ('OIL SERVICE', true);

-- ---------- products ----------
create table products (
  id uuid primary key default gen_random_uuid(),
  material_no text not null unique,          -- e.g. 006002508F1-PB
  description text not null,
  hsn text,
  gst_rate numeric(5,2) not null default 18, -- percent: 0/5/12/18/28/40 etc. (free numeric)
  rate numeric(12,2) not null default 0,
  rate_includes_gst boolean not null default true,  -- reference quotation uses GST-inclusive rates
  unit text default 'NOS',
  brand text,
  category text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index products_search on products using gin ((material_no || ' ' || description) gin_trgm_ops);

-- ---------- quotations ----------
create table quotation_counters (             -- single global counter, never resets
  id int primary key default 1 check (id = 1),
  last_no int not null default 0
);
insert into quotation_counters (id) values (1);

create table quotations (
  id uuid primary key default gen_random_uuid(),
  qtn_no text not null unique,                -- 'CDSC:001/26-27'
  fy text not null,
  seq int not null unique,                    -- global running number
  qtn_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  customer_id uuid references customers(id) on delete set null,
  -- snapshot (so later customer edits don't change issued quotations)
  customer_snapshot jsonb not null,           -- {name,address,gstin,engine_serial_no,engine_model,site_location,contact_number,email}
  service_type text not null,
  site_id text,                               -- defaults to engine serial no
  service_date_from date,
  service_date_to date,
  place_of_supply text,                       -- editable; default 'SITE: <site_location>'
  reverse_charge boolean default false,
  tax_mode text not null check (tax_mode in ('intra','inter')),  -- intra = CGST+SGST, inter = IGST
  -- editable per-quotation copies of settings
  bank_details jsonb not null,
  terms text[] not null,
  signatory_phone text,
  -- totals (computed server-side, stored)
  total_qty numeric(12,2), total_value numeric(12,2), taxable_total numeric(12,2),
  cgst_total numeric(12,2), sgst_total numeric(12,2), igst_total numeric(12,2),
  total_tax numeric(12,2), round_off numeric(12,2), grand_total numeric(12,2),
  amount_in_words text,
  status text default 'draft' check (status in ('draft','sent')),
  pdf_path text,                              -- last generated PDF in storage
  sent_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations(id) on delete cascade,
  sr_no int not null,
  product_id uuid references products(id) on delete set null,
  material_no text,                           -- snapshot fields ↓
  description text not null,
  hsn text,
  qty numeric(12,2) not null,
  gst_rate numeric(5,2) not null,
  rate numeric(12,2) not null,
  rate_includes_gst boolean not null,
  total_value numeric(12,2) not null,
  taxable_value numeric(12,2) not null,
  cgst_rate numeric(5,2), cgst_amount numeric(12,2),
  sgst_rate numeric(5,2), sgst_amount numeric(12,2),
  igst_rate numeric(5,2), igst_amount numeric(12,2)
);

-- ---------- send log ----------
create table quotation_sends (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid references quotations(id) on delete cascade,
  channel text check (channel in ('whatsapp','email')),
  recipient text, status text, provider_id text, error text,
  created_at timestamptz default now()
);

-- ---------- in-app notifications ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete cascade,
  kind text not null,                         -- 'service_due_15' | 'service_due_2' | 'service_due_1' | 'service_overdue'
  due_date date not null,
  title text not null, body text,
  read_at timestamptz,
  whatsapp_status text,                       -- for 15-day reminder
  created_at timestamptz default now(),
  unique (customer_id, kind, due_date)        -- idempotent cron
);

-- ---------- atomic quotation number ----------
create or replace function next_quotation_no(p_date date)
returns table (qtn_no text, fy text, seq int) language plpgsql as $$
declare y int; v_fy text; v_seq int;
begin
  -- Indian FY: Apr–Mar. Date 2026-11-07 -> '26-27'; 2027-02-01 -> '26-27'; 2027-04-01 -> '27-28'
  y := extract(year from p_date)::int - case when extract(month from p_date) < 4 then 1 else 0 end;
  v_fy := lpad((y % 100)::text,2,'0') || '-' || lpad(((y+1) % 100)::text,2,'0');
  -- running number continues across years (never resets); only the FY suffix changes
  update quotation_counters set last_no = last_no + 1 where id = 1
    returning last_no into v_seq;
  return query select 'CDSC:' || lpad(v_seq::text,3,'0') || '/' || v_fy, v_fy, v_seq;
end $$;
```

+ `updated_at` triggers, + RLS enable + `authenticated` policies on every table, + storage buckets.
Numbering starts at 001 and **continues forever — it never resets** at a new financial year; only the `/YY-YY` suffix changes (e.g. last 26-27 quotation `CDSC:245/26-27` → next is `CDSC:246/27-28`). Deleting a quotation does **not** reuse its number.

---

## 8. Feature specs

### 8.1 Customers tab
- Table columns: Name, Type badge, Engine Serial No, Model, Site Location, Contact, Next Service Date, actions (View / Edit / Delete).
- Toolbar: search (name / engine no / contact), filter **Type: All | Individual | Company**, "Add Customer" button.
- Form fields (zod):
  | Field | Rule |
  |---|---|
  | Customer name | required |
  | Customer type | enum individual/company, default individual |
  | Address | textarea |
  | Engine Serial No. | required, unique (show friendly error on conflict) |
  | Engine Model | text |
  | Site location | text |
  | Contact Person | text |
  | Contact Number | Indian mobile, normalise to `+91XXXXXXXXXX` |
  | Email | email, optional |
  | GSTIN | optional, regex `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`, uppercase |
  | Date of commissioning | date |
  | Next Service date | date (≥ commissioning date) |
- View dialog also shows service history and quotations for this customer.

### 8.2 Service tab
- Lists every customer with a `next_service_date`, sorted ascending.
- Status badge computed from days left (IST): **Overdue** (<0, red) · **Due in ≤2 days** (orange) · **Due in ≤15 days** (yellow) · **Upcoming** (neutral).
- Filter chips by status + date range; search.
- Row actions: **Mark as serviced** (dialog: service date, service type, notes, new next-service date — default service date + 6 months, editable) → inserts `service_logs`, updates customer `next_service_date`; **Create quotation** (opens `/quotations/new?engine=<serial>`); **View history**.
- Because it reads from `customers`, adding/editing a customer automatically updates this tab.

#### Reminders (Vercel Cron, daily 03:30 UTC = 09:00 IST)
`vercel.json`: `{"crons":[{"path":"/api/cron/service-reminders","schedule":"30 3 * * *"}]}`

For each customer, `days = next_service_date - today(IST)`:
| days | In-app notification | WhatsApp |
|---|---|---|
| 15 | `service_due_15` | yes — template `WHATSAPP_TEMPLATE_SERVICE_REMINDER` to `company_settings.reminder_whatsapp_numbers` (and to customer if `remind_customer_on_whatsapp`) |
| 2 | `service_due_2` | no |
| 1 | `service_due_1` | no |
| < 0 (first time) | `service_overdue` | no |

- Insert with `on conflict do nothing` (unique key) → safe to rerun. Use `<=` windows (e.g. `days between 0 and 15` and no `service_due_15` yet) so a missed cron day still fires.
- Bell icon: unread count, dropdown list, click → customer; "mark all read". Optional Supabase Realtime subscription on `notifications`.
- Template params: customer name, engine serial no, site location, due date (dd-MMM-yyyy). Write the template text in `docs/whatsapp-templates.md` for the user to submit to Meta.

### 8.3 Products tab
- Table: Material No, Description, HSN, GST %, Rate, Incl. GST?, Unit, Active; search + pagination (server-side, catalogue may be thousands).
- Add / Edit / Delete (with confirmations). Deleting a product used in quotations is allowed (items keep snapshot); prefer "Deactivate" toggle and show it first.
- Fields: material_no (required, unique), description (required), hsn, gst_rate (select 0/5/12/18/28/40 + custom), rate, rate_includes_gst (default **on**), unit, brand, category, is_active.
- **Import** (`/products/import`): upload CSV → parse with Papaparse client-side → **column-mapping step** (dropdown per target field, auto-guess by header name) → preview first 20 rows + validation errors → upsert on `material_no` in batches of 500 via server action → summary (inserted/updated/skipped).
  - Default mapping guesses: `SKU|Material No|Part No → material_no`, `Name|Description → description`, `HSN → hsn`, `Tax|GST → gst_rate`, `Sale Price|Rate|MRP → rate`, `Sale Price Tax Included → rate_includes_gst`, `Measuring Unit|Unit → unit`, `Brand → brand`, `Category 1 → category`.
  - Missing GST → use a "default GST %" input on the import screen (default 18).

> ⚠️ **CSV WARNING — must confirm with user before importing.** The file `product-csv/Product-01 Dec 2026-...csv` (1,756 rows) is a **food/catering catalogue** (e.g. "SEMIGE PAYASA", categories LUNCH / Breakfast / BAKERY), with **no HSN and no Tax values**. It does not look like Creative Diesel's parts list (filters, Valvoline oil, coolant…). Build the generic importer above; do **not** seed this file until the user supplies the correct export. The column layout (SKU, Name, Sale Price, Tax, HSN, Measuring Unit, Brand…) is a typical POS export, so the mapping UI will work once the right file arrives.

### 8.4 Quotations tab

**List:** QTN No, Date, Customer, Engine No, Service Type, Grand Total, Status (Draft/Sent), actions: View · Edit · Delete · Print · Send. Search + date filter.

**Create / Edit form** (`/quotations/new`, `/quotations/[id]/edit`) — mirrors the paper layout:

1. **Header (read-only preview)**: letterhead from `company_settings` (center), QTN No shown as "Assigned on save" for new; Date (editable, default today).
2. **Top-left block**: MAGIEC Code (static from settings, not editable here) · **Service Type** (combobox from `service_types` with "+ Add custom service type" inline and a small ✕ delete on non-system items, delete needs confirm) · **Engine No** (type-ahead search on `engine_serial_no`; selecting fills everything) · Model · Site ID (default = engine serial no, editable) · Site Location.
3. **Bill to Party**: name, address, GSTIN — auto-filled from customer, editable in the quotation only (stored in `customer_snapshot`).
4. **Top-right**: Service Date From / To (optional), Reverse charge (default NO), **Place of supply** (editable, default `SITE: <site_location>`), **Tax mode** auto (see GST rules) with manual override switch.
5. **Items grid**: each row = Material No (combobox search by material_no/description) + Qty. On select, auto-fill Description, HSN, GST %, Rate (all editable per row). Add row / delete row / reorder. Allow a free-text row with no product (e.g. "Service charges…") — user types description, HSN, GST, rate. Live-calculated columns: Total Value, Taxable Value, CGST/SGST or IGST rate+amount.
6. **Totals panel**: Total qty, Total Amount Before Tax, CGST, SGST/UTGST, IGST, Total Tax, Round Off, **Grand Total**, amount in words.
7. **Footer (editable, prefilled from settings)**: Bank details (4 fields), Terms & Conditions (list editor: add/remove/reorder lines), Signatory phone.
8. Save → server action recomputes everything (never trust client totals), calls `next_quotation_no(qtn_date)` for new ones, writes quotation + items in one transaction (use an RPC `save_quotation(payload jsonb)` or sequential inserts with cleanup), regenerates PDF.

**Detail page** `/quotations/[id]`: embedded PDF preview + buttons **[Send Quotation] [Print] [Edit] [Delete]**.

#### GST rules (implement in `lib/gst.ts`, pure functions + unit tests)
- Company state code = `company_settings.state_code` (`29` Karnataka).
- Customer state code = first 2 digits of customer GSTIN. If no GSTIN → state from Place of supply if detectable, else assume intra-state (Karnataka) and show a hint.
- `same state → intra → CGST = SGST = gst_rate/2` · `different → inter → IGST = gst_rate`.
- Per line (rates in reference are **GST-inclusive**):
  ```
  total_value   = round2(qty * rate)
  taxable_value = rate_includes_gst ? round2(total_value / (1 + gst/100)) : total_value
  intra: cgst = sgst = round2(taxable_value * gst/2/100)
  inter: igst = round2(taxable_value * gst/100)
  line_total_incl = rate_includes_gst ? total_value : taxable_value + taxes
  ```
- Totals: sum per column. `pre_round = taxable_total + total_tax`; `grand_total = Math.round(pre_round)`; `round_off = grand_total - pre_round` (shown signed, "-" if 0).
- **Verify against reference** (unit test fixture — all 9 lines of the sample image): taxable 8,017.96, CGST 705.52, SGST 705.52, total tax 1,411.04, grand total 9,429.00. E.g. line 1: 441 incl 18% → taxable 373.73, CGST 33.64, SGST 33.64.
- Amount in words: Indian system (Thousand, Lakh, Crore) → "Rupees Nine Thousand Four Hundred Twenty Nine Only" (+ "and X Paise" if non-zero). `lib/amount-in-words.ts` + tests.

#### Quotation number
- Format `CDSC:001/26-27`, 3-digit zero pad (grows to 4 digits after 999). The number is one global running sequence starting at 001 that **never resets**; the FY suffix (Apr–Mar, from quotation date in IST) is the only part that changes with the year. Generated only by `next_quotation_no()` on first save. Never editable.

### 8.5 PDF / Print layout (`components/pdf/QuotationPdf.tsx`)
- **A4 landscape**, margins ~8mm, black thin borders, font Helvetica (or embed "Calibri-like" e.g. Carlito via `Font.register`), body 8pt, table 7.5pt. Match `quotation-reference/image.png`.
- Top band (3 columns): left = MAGIEC/Service Type/Engine No/Model/Site ID/Site Location; center = letterhead (name bold, address, PH + email, GSTIN & PAN, "QUOTATION", "Invoice under Rule 46 of CGST Rules 2017"); right = QTN NO, DATE, Service Date From/To, "Tax is payable on reverse charge – NO". "Original for Recipient" above top-right.
- Second band: Bill to Party (left) · empty middle · Place of supply / Consignee Address (right).
- Items table columns: Sr. No | Material No. | Description Goods | HSN | Qty | GST RATE | Rate | Total Value | Total Value | Taxable Value | Central Tax (CGST) Rate/Amount | State/UT Tax (SGST/UTGST) Rate/Amount | Integrated Tax (IGST) Rate/Amount. Show "-" in unused tax columns.
- **Pagination**: fixed row height; letterhead + top bands + table header are rendered with `fixed` so they repeat on every page; first page holds ~14 rows, continuation pages ~22 rows (tune). Long descriptions wrap (row grows). Non-last pages end with "Continued on next page…"; totals row, in-words, totals panel, bank details, terms, signature only on the **last page** (`wrap={false}` on that block so it never splits; it moves whole to a new page if needed). Footer on all pages: "Page X of Y" (`render={({pageNumber,totalPages})=>…}`). Test with 1, 9, 30, 60 items.
- Bottom right: "For CREATIVE DIESEL SERVICES AND CONSULTANCY", signature image (from `branding` bucket, if set), "Authorised Signatory", signatory phone (if set).
- Route `GET /api/quotations/[id]/pdf` → streams PDF (`Content-Disposition: inline`). **Print** = open this in a new tab (browser print dialog). Also upload to `quotations/{qtn_no_sanitised}.pdf` and save `pdf_path` on every save.

### 8.6 Send Quotation
Confirm dialog with checkboxes WhatsApp ☑ / Email ☑, showing customer number/email (editable for this send). Then server action:
- **WhatsApp**: `POST https://graph.facebook.com/{v}/{PHONE_NUMBER_ID}/messages` with template `WHATSAPP_TEMPLATE_QUOTATION`, header `document` `{link: <signed URL valid 7 days>, filename: "<qtn_no>.pdf"}`, body params (customer name, qtn no, grand total). Business-initiated messages **must** use an approved template — a plain document message only works inside a 24h customer-initiated window. (Alternative: upload to `/{PHONE_NUMBER_ID}/media` and use `id` instead of `link`.)
- **Email** (Resend): subject `Quotation <qtn_no> – Creative Diesel Services`, short HTML body, PDF attachment (base64 from storage).
- Log each attempt in `quotation_sends`; set status `sent`, `sent_at`. Toast per channel result. Show send history on detail page.

### 8.7 Settings dialog (gear icon)
Edit `company_settings`: letterhead fields (rarely), MAGIEC code, default bank details, default terms, signatory phone, signature upload (PNG, transparent bg preferred, preview), reminder WhatsApp numbers, "also remind customer" toggle, manage service types. Saving needs confirm.

### 8.8 Keyboard shortcuts (implemented)
Source of truth: `src/lib/shortcuts.ts` (`SHORTCUTS` list, also rendered by the `?` help dialog). Global ones live in `src/components/global-shortcuts.tsx` (mounted in `dashboard-shell.tsx`); page ones in the quotation form and detail client. Buttons show hints with `<Kbd>` (`src/components/ui/kbd.tsx`, hidden on mobile).

| Where | Keys | Action |
|---|---|---|
| Anywhere | F2 | New quotation |
| Anywhere | F3 | Add customer (`/customers?new=1` opens the form) |
| Anywhere | F4 | Add product (`/products?new=1`) |
| Anywhere | Alt+1…4 | Customers / Service / Quotations / Products |
| Anywhere (not typing) | `/` | Focus the page search (`data-page-search` attribute) |
| Anywhere (not typing) | `?` | Shortcut help dialog |
| Quotation form | Ctrl+E | Focus Engine Serial No. |
| Quotation form | Enter in Engine No. | Exact lookup → fill customer → jump to first Material No. (blur also fills, silently) |
| Quotation form | Ctrl+I | Add line item, focus its Material No. |
| Quotation form | Enter in Material No. | Exact lookup → fill row → jump to Qty; no match opens the search popover |
| Quotation form | Enter in Qty | Next row's Material No. (adds a row if last) |
| Quotation form | Ctrl+Enter / Ctrl+S | Save (plain Enter never submits the form) |
| Quotation details | Ctrl+P | Open PDF to print |
| Quotation details | Ctrl+Shift+S / Ctrl+Shift+E | Send / Edit |

Avoid browser-reserved combos (Ctrl+T/W/N/Tab, Ctrl+1–9) when adding more.

---

## 9. Project structure

```
app/
  (auth)/login/page.tsx
  (dashboard)/layout.tsx            # sidebar + topbar + bell
  (dashboard)/customers/page.tsx
  (dashboard)/service/page.tsx
  (dashboard)/quotations/page.tsx
  (dashboard)/quotations/new/page.tsx
  (dashboard)/quotations/[id]/page.tsx
  (dashboard)/quotations/[id]/edit/page.tsx
  (dashboard)/products/page.tsx
  (dashboard)/products/import/page.tsx
  api/quotations/[id]/pdf/route.ts
  api/cron/service-reminders/route.ts
components/
  ui/                               # shadcn
  confirm-dialog.tsx                # reusable AlertDialog wrapper (used everywhere)
  data-table.tsx
  customers/  service/  quotations/  products/  settings/  notifications/
  pdf/QuotationPdf.tsx
lib/
  supabase/{server,client,admin,middleware}.ts
  gst.ts  amount-in-words.ts  fy.ts  phone.ts  format.ts (₹ en-IN)
  whatsapp.ts  email.ts  storage.ts
  validators/*.ts                   # zod
actions/                            # server actions per domain
supabase/migrations/0001_init.sql
supabase/seed.sql                   # settings row + OIL SERVICE + ~10 sample products from the reference quotation
docs/whatsapp-templates.md
tests/ (vitest: gst, amount-in-words, fy, phone)
```

Seed products from the reference quotation (usable until the real catalogue arrives):

| material_no | description | hsn | gst | rate |
|---|---|---|---|---|
| 006002508F1-PB | ENGINE OIL FILTER | 84212300 | 18 | 441 |
| 006001918A91-PB | SERVICE KIT FOR ELEMENTS OF FUEL FILTER | 84212900 | 18 | 287 |
| VAL-PWR-675 | VALVOLINE POWEROL SUPER PREMIUM OIL 6.75 LTR CAN | 27101980 | 18 | 3210 |
| VAL-PWR-1 | VALVOLINE POWEROL SUPER PREMIUM OIL 1 LTR CAN | 27101980 | 18 | 484 |
| MISC-001 | Miscellaneous (Dhoti/Taflone/Ins Tape) | 52030000 | 5 | 230 |
| COOLANT-001 | COOLANT | 38200000 | 18 | 239 |
| DW-001 | DISTILLED WATER | 28530010 | 5 | 30 |
| PF-001 | PACKING AND FORWARDING CHARGES | 998719 | 18 | 590 |
| SVC-OIL | SERVICE CHARGES TOWARDS OIL CHANGE SERVICE AND OTHER GENERAL CHECK UP. | 998719 | 18 | 2950 |

(All `rate_includes_gst = true`. Codes other than the first two are placeholders.)

## 10. Conventions
- Server Actions for mutations, return `{ok, error}`; `revalidatePath` after each.
- All money: `numeric` in DB, compute with integer paise or a decimal helper in TS to avoid float drift; display `en-IN` with 2 decimals.
- Dates displayed `dd-MMM-yyyy` (e.g. 07-Nov-2026), stored as `date`.
- Every list: empty state, loading skeleton, error toast.
- Responsive down to 375px (tables scroll horizontally inside their card; forms single column).

## 11. Acceptance checklist
- [ ] Only admin can log in; sign-up impossible; all routes protected; RLS on.
- [ ] Customer CRUD with confirm on save-edit & delete; type filter works; duplicate engine serial blocked.
- [ ] Customer with next service date appears in Service tab with correct status badge.
- [ ] Cron creates 15-day (in-app + WhatsApp), 2-day and 1-day in-app notifications exactly once.
- [ ] Typing engine no in quotation fills top-left + Bill to.
- [ ] Custom service types can be added/deleted; OIL SERVICE can't be deleted.
- [ ] Typing material no fills description/HSN/GST/rate; totals match the reference image to the paisa.
- [ ] GSTIN starting `29` → CGST+SGST; other state → IGST.
- [ ] QTN numbers `CDSC:001/26-27`, `002`… keep counting across years; suffix switches to `27-28` for dates ≥ 1-Apr-2027 without resetting the number.
- [ ] PDF A4 landscape matches reference; 60-item quotation paginates with repeated header, totals only on last page, "Page X of Y".
- [ ] Print opens PDF; Send delivers WhatsApp document + email with attachment (when env configured); send log recorded.
- [ ] Bank details / T&C / signatory phone editable per quotation and as defaults; signature image appears.
- [ ] Product CRUD + CSV import with column mapping and upsert.
- [ ] Light/dark theme per §5.

## 12. Build phases (do in order; each ends runnable)

### Already done (scaffold — `npm run build` passes)
- Next.js 15.5 (App Router, `src/`, TS, Turbopack, `@/*` alias), Tailwind v4, ESLint.
- shadcn/ui (Radix, `nova` preset; `cn` comes from the `cn` package via `src/lib/utils.ts`). Components in `src/components/ui`: alert-dialog, badge, button, calendar, card, checkbox, command, dialog, dropdown-menu, field, input, input-group, label, popover, scroll-area, select, separator, sheet, skeleton, sonner, switch, table, tabs, textarea, tooltip. (No `form` component in this shadcn version — use `field` + react-hook-form `Controller`.)
- Brand theme tokens from §5 applied in `src/app/globals.css`; `ThemeProvider` (next-themes) + `Toaster` in `src/app/layout.tsx`.
- Installed: @supabase/supabase-js, @supabase/ssr, zod v4, react-hook-form, @hookform/resolvers, @tanstack/react-table, @react-pdf/renderer (in `serverExternalPackages`), resend, date-fns, date-fns-tz, next-themes, papaparse, sonner, lucide-react, server-only; dev: vitest, supabase CLI, @types/papaparse, @types/node 24.
- `src/lib/supabase/{client,server,admin,middleware}.ts` + `src/middleware.ts` (redirects unauthenticated users to `/login`; `/api/cron` is public and must check `CRON_SECRET`).
- `src/app/page.tsx` redirects to `/customers`. `.env.example`, `vercel.json` (cron), `supabase/` (from `supabase init`), empty `supabase/migrations/`.
- Scripts: `dev`, `build`, `lint`, `test` (vitest), `db:types`.

1. **Scaffold (remaining)**: login page, dashboard shell with 4 tabs + gear + bell + theme toggle, `confirm-dialog`.
2. **DB**: migration + RLS + seed + storage buckets; generate types (`supabase gen types typescript`).
3. **Products**: CRUD + search + importer.
4. **Customers**: CRUD + filters + view dialog.
5. **Service**: list, statuses, mark-as-serviced, history.
6. **Core libs + tests**: `gst.ts`, `amount-in-words.ts`, `fy.ts` with reference fixture.
7. **Quotations**: form, lookups, service types, save RPC/numbering, list, edit, delete.
8. **PDF**: `QuotationPdf`, pagination, PDF route, storage upload, Print.
9. **Settings dialog** + signature upload.
10. **Send**: WhatsApp + Resend + send log.
11. **Notifications**: cron route, `vercel.json`, bell UI, WhatsApp reminder template doc.
12. **Polish & deploy**: responsive pass, empty/loading states, Vercel env vars, smoke test checklist §11.

## 13. Open questions for the user (agent: build with the default, flag in final report)
1. **Product CSV** looks like a food catalogue (see §8.3). Correct parts export needed. *Default: don't import; seed the 9 reference items.*
2. **Who gets the 15-day WhatsApp reminder** — the Creative Diesel owner, the customer, or both? *Default: owner numbers from Settings; customer toggle off.*
3. ~~QTN numbering reset~~ — **decided:** starts at 001 in this software and continues, never resets; 3-digit pad.
4. **Rates GST-inclusive?** Reference implies yes. *Default: inclusive per product, toggleable.*
5. **Next service interval** after "Mark as serviced". *Default: +6 months, editable.*
6. Signature image and signatory phone — user will provide; Resend sender domain must be verified; Meta templates must be approved before WhatsApp sending works.
