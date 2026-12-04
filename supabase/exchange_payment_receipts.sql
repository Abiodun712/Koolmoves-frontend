-- Private storage for exchange payment receipts.
-- Apply this file once, by hand, in the Supabase SQL editor AFTER this change
-- is merged. Do not apply it before merge, and do not apply it from this
-- repository. Do not re-run earlier SQL files. Do not change env vars,
-- secrets, webhooks, or live config from here.
--
-- One private bucket, exchange-payment-receipts, holds two kinds of file:
--   {user_id}/naira/{file}   customer proof of the Naira transfer
--   {user_id}/rmb/{file}     admin proof of the RMB payment
-- The app stores that object path on exchange_requests.receipts or
-- exchange_requests.rmb_payment_proof and opens it with a one-hour signed URL.
--
-- Existing public https URLs already saved on those columns are left as they
-- are. This file does not move old files and does not change the public
-- payment-receipts bucket (QR codes and goods photos still use that bucket).
-- There is no fallback bucket. A failed upload must not save a URL for a
-- different bucket.
--
-- Customers can upload and read only their own naira/ files. Admins can read
-- and write every file in this bucket. Customers still cannot list admin_banks.

insert into storage.buckets (id, name, public)
values ('exchange-payment-receipts', 'exchange-payment-receipts', false)
on conflict (id) do update set public = false;

drop policy if exists "exchange_receipts_select_own_naira" on storage.objects;
create policy "exchange_receipts_select_own_naira"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'exchange-payment-receipts'
    and split_part(name, '/', 1) = auth.uid()::text
    and split_part(name, '/', 2) = 'naira'
  );

drop policy if exists "exchange_receipts_insert_own_naira" on storage.objects;
create policy "exchange_receipts_insert_own_naira"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'exchange-payment-receipts'
    and split_part(name, '/', 1) = auth.uid()::text
    and split_part(name, '/', 2) = 'naira'
  );

drop policy if exists "exchange_receipts_admin_all" on storage.objects;
create policy "exchange_receipts_admin_all"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'exchange-payment-receipts'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    bucket_id = 'exchange-payment-receipts'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );
