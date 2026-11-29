-- Require an RMB receiving method on new exchange requests.
-- Apply ONLY this file by hand in the Supabase SQL editor, after
-- exchange_request_requires_receipt_and_rmb.sql and
-- exchange_request_requires_naira_account.sql have already been applied.
-- Do not re-run exchange_naira_assignment.sql, exchange_naira_replace_account.sql,
-- exchange_request_requires_receipt_and_rmb.sql, exchange_request_requires_naira_account.sql,
-- or telegram_rate_autopost.sql.
-- Do not change env vars, secrets, webhooks, or live config from here.
--
-- This script does not drop exchange_requests, does not delete or rewrite existing
-- rows, and does not drop the receipt or Naira assignment triggers. Those checks
-- stay in force. It does not replace request_exchange_naira_account or
-- replace_exchange_naira_account.
--
-- New inserts must set rmb_receive_method and that method's details:
--   bank     bank_name, recipient_name (account name), rmb_account_number.
--            qr_code must be empty.
--   alipay   recipient_name and rmb_account_number (phone, email, or Alipay ID).
--            bank_name must be Alipay. qr_code is optional and does not replace
--            the Alipay account.
--   wechat   recipient_name, rmb_account_number (WeChat ID or phone), and qr_code.
--            bank_name must be WeChat.
-- A receipt is still required on the insert.
--
-- Until this file is applied, the website form still refuses a submit that has
-- no method or is missing that method's details, but a direct insert can still
-- save one.

alter table public.exchange_requests
  add column if not exists rmb_receive_method text;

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

create or replace function public.exchange_requests_require_rmb_method()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  method text;
begin
  if nullif(btrim(coalesce(new.receipts, '')), '') is null then
    raise exception 'Exchange request requires a proof of payment receipt';
  end if;

  method := lower(btrim(coalesce(new.rmb_receive_method, '')));

  if method = 'bank' then
    if nullif(btrim(coalesce(new.bank_name, '')), '') is null
       or nullif(btrim(coalesce(new.recipient_name, '')), '') is null
       or nullif(btrim(coalesce(new.rmb_account_number, '')), '') is null then
      raise exception 'Exchange request requires bank receiving details: bank name, account name, and account number';
    end if;
    if nullif(btrim(coalesce(new.qr_code, '')), '') is not null then
      raise exception 'Exchange request rejects a QR code for a bank account';
    end if;
    return new;
  end if;

  if method = 'alipay' then
    if nullif(btrim(coalesce(new.recipient_name, '')), '') is null
       or nullif(btrim(coalesce(new.rmb_account_number, '')), '') is null
       or lower(btrim(coalesce(new.bank_name, ''))) is distinct from 'alipay' then
      raise exception 'Exchange request requires Alipay receiving details: recipient name and Alipay account. A QR code does not replace the Alipay account';
    end if;
    return new;
  end if;

  if method = 'wechat' then
    if nullif(btrim(coalesce(new.recipient_name, '')), '') is null
       or nullif(btrim(coalesce(new.rmb_account_number, '')), '') is null
       or nullif(btrim(coalesce(new.qr_code, '')), '') is null
       or lower(btrim(coalesce(new.bank_name, ''))) is distinct from 'wechat' then
      raise exception 'Exchange request requires WeChat receiving details: recipient name, WeChat ID or phone, and QR code';
    end if;
    return new;
  end if;

  raise exception 'Exchange request requires an RMB receiving method: bank, alipay, or wechat';
end;
$$;

drop trigger if exists exchange_requests_require_rmb_method on public.exchange_requests;
create trigger exchange_requests_require_rmb_method
  before insert on public.exchange_requests
  for each row
  execute function public.exchange_requests_require_rmb_method();
