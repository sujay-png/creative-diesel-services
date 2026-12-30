-- Replace service_date_from / service_date_to usage with service_due_date on quotations.

alter table quotations
  add column if not exists service_due_date date;

update quotations
set service_due_date = coalesce(service_date_to, service_date_from)
where service_due_date is null
  and (service_date_to is not null or service_date_from is not null);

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
      service_type, site_id, service_due_date,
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
      nullif(p_payload->>'service_due_date', '')::date,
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
      service_due_date = nullif(p_payload->>'service_due_date', '')::date,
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
