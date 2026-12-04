-- Creative Diesel Services and Consultancy — Initial Schema

create extension if not exists pg_trgm;

-- ---------- updated_at trigger helper ----------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- settings (singleton row id=1) ----------
create table company_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'CREATIVE DIESEL SERVICES AND CONSULTANCY',
  address_lines text[] not null default array[
    'GROUND FLOOR, D. NO. 3-25E, NANDA GOKULA,',
    'NEKKILA GUDDA ROAD, MALEMAR DEREBAIL, MANGALORE-575006'
  ],
  phone text default '9742294148',
  email text default 'CREATIVEDIESEL@GMAIL.COM',
  gstin text not null default '29AIDPB1600L1ZN',
  pan text default 'AIDPB1600L',
  state_code char(2) not null default '29',
  magiec_code text not null default 'EBU47816',
  bank_details jsonb not null default '{"name":"CREATIVE DIESEL SERVICES AND CONSULTANCY","bank":"INDIAN OVERSEAS BANK - DEREBAIL BRANCH, MANGALORE-575008","account_no":"176902000000048","ifsc":"IOBA0001769"}'::jsonb,
  terms text[] not null default array[
    'Completion Of Work: With in Three Days after receiving Purchase Order',
    'Payment: 100% Advance along with Purchase Order',
    'If any extra parts or work required while carrying out Job will be done after getting necessary approval from you.',
    'Qtn Validity Only 15 Days'
  ],
  signatory_phone text,
  signature_path text,
  reminder_whatsapp_numbers text[] default '{}',
  remind_customer_on_whatsapp boolean default false,
  updated_at timestamptz default now()
);
insert into company_settings (id) values (1) on conflict (id) do nothing;

create trigger trg_company_settings_updated_at
  before update on company_settings
  for each row execute function set_updated_at();

-- ---------- customers ----------
create type customer_type as enum ('individual', 'company');

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  customer_type customer_type not null default 'individual',
  address text,
  engine_serial_no text not null unique,
  engine_model text,
  site_location text,
  contact_person text,
  contact_number text,
  email text,
  gstin text,
  commissioning_date date,
  next_service_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_customers_next_service_date on customers (next_service_date);
create index customers_search on customers using gin ((name || ' ' || engine_serial_no) gin_trgm_ops);

create trigger trg_customers_updated_at
  before update on customers
  for each row execute function set_updated_at();

-- ---------- service history ----------
  create table service_logs (
    id uuid primary key default gen_random_uuid(),
    customer_id uuid not null references customers(id) on delete cascade,
    service_date date not null,
    service_type text,
    notes text,
    next_service_date date,
    quotation_id uuid,
    created_at timestamptz default now()
  );
  create index idx_service_logs_customer_id on service_logs (customer_id, service_date desc);

-- ---------- service types ----------
create table service_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_system boolean default false,
  created_at timestamptz default now()
);
insert into service_types (name, is_system) values ('OIL SERVICE', true) on conflict (name) do nothing;

-- ---------- products ----------
create table products (
  id uuid primary key default gen_random_uuid(),
  material_no text not null unique,
  description text not null,
  hsn text,
  gst_rate numeric(5,2) not null default 18,
  rate numeric(12,2) not null default 0,
  rate_includes_gst boolean not null default true,
  unit text default 'NOS',
  brand text,
  category text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index products_search on products using gin ((material_no || ' ' || description) gin_trgm_ops);

create trigger trg_products_updated_at
  before update on products
  for each row execute function set_updated_at();

-- ---------- quotations ----------
create table quotation_counters (
  id int primary key default 1 check (id = 1),
  last_no int not null default 0
);
insert into quotation_counters (id) values (1) on conflict (id) do nothing;

create table quotations (
  id uuid primary key default gen_random_uuid(),
  qtn_no text not null unique,
  fy text not null,
  seq int not null unique,
  qtn_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  customer_id uuid references customers(id) on delete set null,
  customer_snapshot jsonb not null,
  service_type text not null,
  site_id text,
  service_date_from date,
  service_date_to date,
  place_of_supply text,
  reverse_charge boolean default false,
  tax_mode text not null check (tax_mode in ('intra', 'inter')),
  bank_details jsonb not null,
  terms text[] not null,
  signatory_phone text,
  total_qty numeric(12,2),
  total_value numeric(12,2),
  taxable_total numeric(12,2),
  cgst_total numeric(12,2),
  sgst_total numeric(12,2),
  igst_total numeric(12,2),
  total_tax numeric(12,2),
  round_off numeric(12,2),
  grand_total numeric(12,2),
  amount_in_words text,
  status text default 'draft' check (status in ('draft', 'sent')),
  pdf_path text,
  sent_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_quotations_qtn_date on quotations (qtn_date desc);
create index idx_quotations_customer_id on quotations (customer_id);

create trigger trg_quotations_updated_at
  before update on quotations
  for each row execute function set_updated_at();

create table quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations(id) on delete cascade,
  sr_no int not null,
  product_id uuid references products(id) on delete set null,
  material_no text,
  description text not null,
  hsn text,
  qty numeric(12,2) not null,
  gst_rate numeric(5,2) not null,
  rate numeric(12,2) not null,
  rate_includes_gst boolean not null,
  total_value numeric(12,2) not null,
  taxable_value numeric(12,2) not null,
  cgst_rate numeric(5,2),
  cgst_amount numeric(12,2),
  sgst_rate numeric(5,2),
  sgst_amount numeric(12,2),
  igst_rate numeric(5,2),
  igst_amount numeric(12,2)
);
create index idx_quotation_items_quotation_id on quotation_items (quotation_id, sr_no);

-- ---------- send log ----------
create table quotation_sends (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid references quotations(id) on delete cascade,
  channel text check (channel in ('whatsapp', 'email')),
  recipient text,
  status text,
  provider_id text,
  error text,
  created_at timestamptz default now()
);
create index idx_quotation_sends_quotation_id on quotation_sends (quotation_id, created_at desc);

-- ---------- in-app notifications ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete cascade,
  kind text not null,
  due_date date not null,
  title text not null,
  body text,
  read_at timestamptz,
  whatsapp_status text,
  created_at timestamptz default now(),
  unique (customer_id, kind, due_date)
);
create index idx_notifications_unread on notifications (read_at, created_at desc);

-- ---------- atomic quotation number ----------
create or replace function next_quotation_no(p_date date)
returns table (qtn_no text, fy text, seq int) language plpgsql as $$
declare
  y int;
  v_fy text;
  v_seq int;
begin
  y := extract(year from p_date)::int - case when extract(month from p_date) < 4 then 1 else 0 end;
  v_fy := lpad((y % 100)::text, 2, '0') || '-' || lpad(((y + 1) % 100)::text, 2, '0');
  update quotation_counters set last_no = last_no + 1 where id = 1
    returning last_no into v_seq;
  return query select 'CDSC:' || lpad(v_seq::text, 3, '0') || '/' || v_fy, v_fy, v_seq;
end $$;

-- ---------- atomic save_quotation RPC ----------
create or replace function save_quotation(p_payload jsonb)
returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_is_new boolean;
  v_qtn_date date;
  v_qtn_no text;
  v_fy text;
  v_seq int;
  v_item jsonb;
begin
  v_id := nullif(p_payload->>'id', '')::uuid;
  v_is_new := v_id is null;
  v_qtn_date := (p_payload->>'qtn_date')::date;

  if v_is_new then
    select q.qtn_no, q.fy, q.seq into v_qtn_no, v_fy, v_seq
    from next_quotation_no(v_qtn_date) as q;

    insert into quotations (
      qtn_no, fy, seq, qtn_date, customer_id, customer_snapshot,
      service_type, site_id, service_date_from, service_date_to,
      place_of_supply, reverse_charge, tax_mode,
      bank_details, terms, signatory_phone,
      total_qty, total_value, taxable_total,
      cgst_total, sgst_total, igst_total,
      total_tax, round_off, grand_total, amount_in_words, status
    ) values (
      v_qtn_no, v_fy, v_seq, v_qtn_date,
      nullif(p_payload->>'customer_id', '')::uuid,
      p_payload->'customer_snapshot',
      p_payload->>'service_type',
      nullif(p_payload->>'site_id', ''),
      nullif(p_payload->>'service_date_from', '')::date,
      nullif(p_payload->>'service_date_to', '')::date,
      nullif(p_payload->>'place_of_supply', ''),
      coalesce((p_payload->>'reverse_charge')::boolean, false),
      p_payload->>'tax_mode',
      p_payload->'bank_details',
      array(select jsonb_array_elements_text(p_payload->'terms')),
      nullif(p_payload->>'signatory_phone', ''),
      (p_payload->>'total_qty')::numeric,
      (p_payload->>'total_value')::numeric,
      (p_payload->>'taxable_total')::numeric,
      (p_payload->>'cgst_total')::numeric,
      (p_payload->>'sgst_total')::numeric,
      (p_payload->>'igst_total')::numeric,
      (p_payload->>'total_tax')::numeric,
      (p_payload->>'round_off')::numeric,
      (p_payload->>'grand_total')::numeric,
      p_payload->>'amount_in_words',
      coalesce(nullif(p_payload->>'status', ''), 'draft')
    )
    returning id into v_id;
  else
    update quotations set
      qtn_date = v_qtn_date,
      customer_id = nullif(p_payload->>'customer_id', '')::uuid,
      customer_snapshot = p_payload->'customer_snapshot',
      service_type = p_payload->>'service_type',
      site_id = nullif(p_payload->>'site_id', ''),
      service_date_from = nullif(p_payload->>'service_date_from', '')::date,
      service_date_to = nullif(p_payload->>'service_date_to', '')::date,
      place_of_supply = nullif(p_payload->>'place_of_supply', ''),
      reverse_charge = coalesce((p_payload->>'reverse_charge')::boolean, false),
      tax_mode = p_payload->>'tax_mode',
      bank_details = p_payload->'bank_details',
      terms = array(select jsonb_array_elements_text(p_payload->'terms')),
      signatory_phone = nullif(p_payload->>'signatory_phone', ''),
      total_qty = (p_payload->>'total_qty')::numeric,
      total_value = (p_payload->>'total_value')::numeric,
      taxable_total = (p_payload->>'taxable_total')::numeric,
      cgst_total = (p_payload->>'cgst_total')::numeric,
      sgst_total = (p_payload->>'sgst_total')::numeric,
      igst_total = (p_payload->>'igst_total')::numeric,
      total_tax = (p_payload->>'total_tax')::numeric,
      round_off = (p_payload->>'round_off')::numeric,
      grand_total = (p_payload->>'grand_total')::numeric,
      amount_in_words = p_payload->>'amount_in_words'
    where id = v_id;

    delete from quotation_items where quotation_id = v_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_payload->'items')
  loop
    insert into quotation_items (
      quotation_id, sr_no, product_id, material_no, description, hsn,
      qty, gst_rate, rate, rate_includes_gst,
      total_value, taxable_value,
      cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount
    ) values (
      v_id,
      (v_item->>'sr_no')::int,
      nullif(v_item->>'product_id', '')::uuid,
      nullif(v_item->>'material_no', ''),
      v_item->>'description',
      nullif(v_item->>'hsn', ''),
      (v_item->>'qty')::numeric,
      (v_item->>'gst_rate')::numeric,
      (v_item->>'rate')::numeric,
      coalesce((v_item->>'rate_includes_gst')::boolean, true),
      (v_item->>'total_value')::numeric,
      (v_item->>'taxable_value')::numeric,
      (v_item->>'cgst_rate')::numeric,
      (v_item->>'cgst_amount')::numeric,
      (v_item->>'sgst_rate')::numeric,
      (v_item->>'sgst_amount')::numeric,
      (v_item->>'igst_rate')::numeric,
      (v_item->>'igst_amount')::numeric
    );
  end loop;

  return v_id;
end $$;

-- ---------- RLS ----------
alter table company_settings enable row level security;
alter table customers enable row level security;
alter table service_logs enable row level security;
alter table service_types enable row level security;
alter table products enable row level security;
alter table quotation_counters enable row level security;
alter table quotations enable row level security;
alter table quotation_items enable row level security;
alter table quotation_sends enable row level security;
alter table notifications enable row level security;

create policy "authenticated_all" on company_settings for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on customers for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on service_logs for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on service_types for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on products for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on quotation_counters for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on quotations for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on quotation_items for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on quotation_sends for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated_all" on notifications for all to authenticated using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ---------- Storage buckets ----------
insert into storage.buckets (id, name, public)
values
  ('quotations', 'quotations', false),
  ('branding', 'branding', false)
on conflict (id) do nothing;

create policy "authenticated_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id in ('quotations', 'branding'));

create policy "authenticated_storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('quotations', 'branding'));

create policy "authenticated_storage_update" on storage.objects
  for update to authenticated
  using (bucket_id in ('quotations', 'branding'));

create policy "authenticated_storage_delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('quotations', 'branding'));
