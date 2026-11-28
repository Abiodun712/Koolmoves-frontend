-- Block new exchange requests that have no requested Naira account for this customer and transaction.
-- Follow-up to exchange_naira_assignment.sql.
-- Apply ONLY this file by hand in the Supabase SQL editor after exchange_naira_assignment.sql
-- has already been applied.
-- Do not re-run exchange_naira_assignment.sql, exchange_naira_replace_account.sql,
-- or exchange_request_requires_receipt_and_rmb.sql.
-- Do not change env vars, secrets, webhooks, or live config from here.
--
-- This script does not replace request_exchange_naira_account or replace_exchange_naira_account.
-- It does not drop exchange_requests or exchange_naira_assignments, does not rewrite existing
-- rows, and does not change status updates on rows that are already saved.
--
-- New inserts must include transaction_key. A row must already exist in
-- exchange_naira_assignments for that same user_id and transaction_key, with the stored
-- bank name, account name, and account number filled in. A receipt or RMB details alone
-- do not satisfy this check.
--
-- Until this file is applied, the website form still refuses a submit when no Naira account
-- is shown, but a direct insert into exchange_requests can still save one. After this file
-- is applied, the form sends transaction_key on the insert. Apply this file so that column
-- exists before those submits are saved.

alter table public.exchange_requests
  add column if not exists transaction_key text;

create or replace function public.exchange_requests_require_naira_assignment()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  has_assignment boolean;
begin
  has_assignment := new.user_id is not null
    and nullif(btrim(coalesce(new.transaction_key, '')), '') is not null
    and exists (
      select 1
      from public.exchange_naira_assignments a
      where a.user_id = new.user_id
        and a.transaction_key = new.transaction_key
        and nullif(btrim(coalesce(a.bank_name, '')), '') is not null
        and nullif(btrim(coalesce(a.account_name, '')), '') is not null
        and nullif(btrim(coalesce(a.account_number, '')), '') is not null
    );

  if not has_assignment then
    raise exception 'Exchange request requires a requested Naira account for this customer and transaction';
  end if;

  return new;
end;
$$;

drop trigger if exists exchange_requests_require_naira_assignment on public.exchange_requests;
create trigger exchange_requests_require_naira_assignment
  before insert on public.exchange_requests
  for each row
  execute function public.exchange_requests_require_naira_assignment();
