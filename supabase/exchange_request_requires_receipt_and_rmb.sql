-- Block new exchange requests that have no proof of payment or incomplete RMB receiving details.
-- Apply ONLY this file by hand in the Supabase SQL editor.
-- Do not re-run other SQL files. Do not change env vars, secrets, webhooks, or live config from here.
-- This script does not drop exchange_requests, does not rewrite existing rows, and does not
-- change status updates on rows that are already saved.
--
-- New inserts must include:
--   receipts                  a non-blank proof-of-payment URL
--   bank_name                 bank or wallet name
--   recipient_name            recipient name
--   rmb_account_number        account, wallet ID, phone, or card number
-- The optional QR column (qr_code) is added if it is missing. A QR alone does not satisfy
-- the receiving-details check, because the customer form has no payout-method choice.
--
-- Until this file is applied, the website form still refuses incomplete submits, but a
-- direct insert into exchange_requests can still save one.

alter table public.exchange_requests
  add column if not exists receipts text;

alter table public.exchange_requests
  add column if not exists bank_name text;

alter table public.exchange_requests
  add column if not exists recipient_name text;

alter table public.exchange_requests
  add column if not exists rmb_account_number text;

alter table public.exchange_requests
  add column if not exists qr_code text;

create or replace function public.exchange_requests_require_receipt_and_rmb()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  has_receipt boolean;
  has_rmb boolean;
begin
  has_receipt := nullif(btrim(coalesce(new.receipts, '')), '') is not null;
  has_rmb := nullif(btrim(coalesce(new.bank_name, '')), '') is not null
    and nullif(btrim(coalesce(new.recipient_name, '')), '') is not null
    and nullif(btrim(coalesce(new.rmb_account_number, '')), '') is not null;

  if not has_receipt then
    raise exception 'Exchange request requires a proof of payment receipt';
  end if;

  if not has_rmb then
    raise exception 'Exchange request requires RMB receiving details: bank or wallet name, recipient name, and account number';
  end if;

  return new;
end;
$$;

drop trigger if exists exchange_requests_require_receipt_and_rmb on public.exchange_requests;
create trigger exchange_requests_require_receipt_and_rmb
  before insert on public.exchange_requests
  for each row
  execute function public.exchange_requests_require_receipt_and_rmb();
