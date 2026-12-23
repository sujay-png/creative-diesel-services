-- Per-user data isolation using Supabase Auth user UUID (auth.uid()).
-- Products and service_types remain shared across all authenticated users.

-- 1. Add user_id column referencing auth.users(id) with default auth.uid()
alter table company_settings
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table customers
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table service_logs
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table quotation_counters
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table quotations
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table quotation_items
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table quotation_sends
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table notifications
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

-- 2. Backfill existing rows to the earliest existing auth user (if any)
do $$
declare
  v_first_user uuid;
begin
  select id into v_first_user
  from auth.users
  order by created_at asc
  limit 1;

  if v_first_user is not null then
    update company_settings set user_id = v_first_user where user_id is null;
    update customers set user_id = v_first_user where user_id is null;
    update service_logs set user_id = v_first_user where user_id is null;
    update quotation_counters set user_id = v_first_user where user_id is null;
    update quotations set user_id = v_first_user where user_id is null;
    update quotation_items set user_id = v_first_user where user_id is null;
    update quotation_sends set user_id = v_first_user where user_id is null;
    update notifications set user_id = v_first_user where user_id is null;
  end if;
end $$;

-- 3. Scope unique constraints and singleton tables per user_id
alter table customers drop constraint if exists customers_engine_serial_no_key;
alter table customers add constraint customers_user_engine_serial_key unique (user_id, engine_serial_no);

alter table quotations drop constraint if exists quotations_qtn_no_key;
alter table quotations drop constraint if exists quotations_seq_key;
alter table quotations add constraint quotations_user_qtn_no_key unique (user_id, qtn_no);
alter table quotations add constraint quotations_user_seq_key unique (user_id, seq);

alter table company_settings drop constraint if exists company_settings_id_check;
create sequence if not exists company_settings_id_seq;
select setval('company_settings_id_seq', coalesce((select max(id) from company_settings), 1));
alter table company_settings alter column id set default nextval('company_settings_id_seq');
alter table company_settings add constraint company_settings_user_id_key unique (user_id);

alter table quotation_counters drop constraint if exists quotation_counters_id_check;
create sequence if not exists quotation_counters_id_seq;
select setval('quotation_counters_id_seq', coalesce((select max(id) from quotation_counters), 1));
alter table quotation_counters alter column id set default nextval('quotation_counters_id_seq');
alter table quotation_counters add constraint quotation_counters_user_id_key unique (user_id);

-- Indexes for user_id filtering
create index if not exists idx_customers_user_id on customers (user_id);
create index if not exists idx_service_logs_user_id on service_logs (user_id);
create index if not exists idx_quotations_user_id on quotations (user_id);
create index if not exists idx_notifications_user_id on notifications (user_id);

-- 4. Update RPC functions to scope by auth.uid()
create or replace function next_quotation_no(p_date date)
returns table (qtn_no text, fy text, seq int) language plpgsql as $$
declare
  y int;
  v_fy text;
  v_seq int;
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  y := extract(year from p_date)::int - case when extract(month from p_date) < 4 then 1 else 0 end;
  v_fy := lpad((y % 100)::text, 2, '0') || '-' || lpad(((y + 1) % 100)::text, 2, '0');

  insert into quotation_counters (user_id, last_no)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  update quotation_counters
  set last_no = last_no + 1
  where user_id = v_user_id
  returning last_no into v_seq;

  return query select 'CDSC:' || lpad(v_seq::text, 3, '0') || '/' || v_fy, v_fy, v_seq;
end $$;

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
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  v_id := nullif(p_payload->>'id', '')::uuid;
  v_is_new := v_id is null;
  v_qtn_date := (p_payload->>'qtn_date')::date;

  if v_is_new then
    select q.qtn_no, q.fy, q.seq into v_qtn_no, v_fy, v_seq
    from next_quotation_no(v_qtn_date) as q;

    insert into quotations (
      user_id, qtn_no, fy, seq, qtn_date, customer_id, customer_snapshot,
      service_type, site_id, service_date_from, service_date_to,
      place_of_supply, reverse_charge, tax_mode,
      bank_details, terms, signatory_phone,
      total_qty, total_value, taxable_total,
      cgst_total, sgst_total, igst_total,
      total_tax, round_off, grand_total, amount_in_words, status
    ) values (
      v_user_id, v_qtn_no, v_fy, v_seq, v_qtn_date,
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
    where id = v_id and user_id = v_user_id;

    if not found then
      raise exception 'Quotation not found';
    end if;

    delete from quotation_items where quotation_id = v_id and user_id = v_user_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_payload->'items')
  loop
    insert into quotation_items (
      user_id, quotation_id, sr_no, product_id, material_no, description, hsn,
      qty, gst_rate, rate, rate_includes_gst,
      total_value, taxable_value,
      cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount
    ) values (
      v_user_id,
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

-- 5. Replace global RLS policies with per-user policies (products & service_types stay shared)
drop policy if exists "authenticated_all" on company_settings;
drop policy if exists "authenticated_all" on customers;
drop policy if exists "authenticated_all" on service_logs;
drop policy if exists "authenticated_all" on quotation_counters;
drop policy if exists "authenticated_all" on quotations;
drop policy if exists "authenticated_all" on quotation_items;
drop policy if exists "authenticated_all" on quotation_sends;
drop policy if exists "authenticated_all" on notifications;

create policy "user_own_all" on company_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on customers
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on service_logs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on quotation_counters
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on quotations
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on quotation_items
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on quotation_sends
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "user_own_all" on notifications
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
