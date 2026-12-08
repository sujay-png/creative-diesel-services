-- Search indexes that match how the app actually queries.
-- The app searches each column with `col ILIKE '%text%'` (combined with OR),
-- which can't use the combined-expression indexes from 0001, so those are
-- replaced with one trigram index per searched column.

create extension if not exists pg_trgm;

-- Products: material no. / description (≈9k-part catalogue)
drop index if exists products_search;
create index if not exists idx_products_material_no_trgm
  on products using gin (material_no gin_trgm_ops);
create index if not exists idx_products_description_trgm
  on products using gin (description gin_trgm_ops);

-- Customers: name / engine serial / contact number
drop index if exists customers_search;
create index if not exists idx_customers_name_trgm
  on customers using gin (name gin_trgm_ops);
create index if not exists idx_customers_engine_serial_trgm
  on customers using gin (engine_serial_no gin_trgm_ops);
create index if not exists idx_customers_contact_trgm
  on customers using gin (contact_number gin_trgm_ops);

-- Quotations list: search fields + newest-first ordering used for paging
create index if not exists idx_quotations_qtn_no_trgm
  on quotations using gin (qtn_no gin_trgm_ops);
create index if not exists idx_quotations_customer_name_trgm
  on quotations using gin ((customer_snapshot ->> 'name') gin_trgm_ops);
create index if not exists idx_quotations_engine_no_trgm
  on quotations using gin ((customer_snapshot ->> 'engine_serial_no') gin_trgm_ops);
create index if not exists idx_quotations_seq_desc
  on quotations (seq desc);

-- The exact type-to-fill lookups (`ILIKE 'N4H23M14845'`, no wildcards) also use
-- the trigram indexes above, so no extra lower() indexes are needed.
