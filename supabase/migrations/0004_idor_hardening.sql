-- Close the remaining ways one account could reach another account's data.
-- Changes access rules only; no rows or files are touched. Safe to re-run.

-- 1. Storage: the app reads and writes files only from the server (service
--    role), so signed-in users need no direct access. The old policies let any
--    account read, replace or delete every quotation PDF and signature.
drop policy if exists "authenticated_storage_select" on storage.objects;
drop policy if exists "authenticated_storage_insert" on storage.objects;
drop policy if exists "authenticated_storage_update" on storage.objects;
drop policy if exists "authenticated_storage_delete" on storage.objects;

-- 2. Rows may only point at a customer/quotation owned by the same user.
--    Foreign keys ignore row-level security, so without this an account could
--    attach rows to another account's customer (and block their reminders).
--    `(select auth.uid())` is evaluated once per query instead of once per row.
drop policy if exists "user_own_all" on company_settings;
create policy "user_own_all" on company_settings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "user_own_all" on customers;
create policy "user_own_all" on customers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "user_own_all" on quotation_counters;
create policy "user_own_all" on quotation_counters for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "user_own_all" on quotations;
create policy "user_own_all" on quotations for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (customer_id is null or exists (
      select 1 from customers c
      where c.id = customer_id and c.user_id = (select auth.uid())))
  );

drop policy if exists "user_own_all" on service_logs;
create policy "user_own_all" on service_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from customers c
      where c.id = customer_id and c.user_id = (select auth.uid()))
  );

drop policy if exists "user_own_all" on notifications;
create policy "user_own_all" on notifications for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (customer_id is null or exists (
      select 1 from customers c
      where c.id = customer_id and c.user_id = (select auth.uid())))
  );

drop policy if exists "user_own_all" on quotation_items;
create policy "user_own_all" on quotation_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from quotations q
      where q.id = quotation_id and q.user_id = (select auth.uid()))
  );

drop policy if exists "user_own_all" on quotation_sends;
create policy "user_own_all" on quotation_sends for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from quotations q
      where q.id = quotation_id and q.user_id = (select auth.uid()))
  );
