-- Follow-up to exchange_naira_assignment.sql.
-- Apply ONLY this file in the Supabase SQL editor after that earlier file has already been applied.
-- Do not re-run exchange_naira_assignment.sql or exchange_request_requires_receipt_and_rmb.sql.
-- Do not change env vars, secrets, webhooks, or live config from here.
--
-- replace_exchange_naira_account keeps the same exchange_naira_assignments row for this
-- customer and transaction id, and stores a different active admin_banks account on it.
-- It does not select the account currently stored. It prefers an active account that
-- was not used earlier on this same exchange. Earlier account ids are kept on the row.
-- If no other active account exists, it raises no_other_naira_account and does not
-- update the row. A submitted exchange (one that already has a reference) is left as stored.
--
-- request_exchange_naira_account is not replaced. A later request for the same transaction
-- still returns whatever this row stores, including after a successful replacement.

alter table public.exchange_naira_assignments
  add column if not exists previous_admin_bank_ids bigint[] not null default '{}';

create or replace function public.replace_exchange_naira_account(p_transaction_key text)
returns table (
  bank_name text,
  account_name text,
  account_number text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  existing public.exchange_naira_assignments%rowtype;
  prior_ids bigint[];
  picked_id bigint;
  picked_bank_name text;
  picked_account_name text;
  picked_account_number text;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if p_transaction_key is null
     or p_transaction_key !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'invalid_transaction';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || p_transaction_key, 0));

  select a.*
  into existing
  from public.exchange_naira_assignments a
  where a.user_id = uid
    and a.transaction_key = p_transaction_key
  for update;

  if not found then
    raise exception 'no_naira_assignment';
  end if;

  if existing.exchange_reference is not null then
    raise exception 'exchange_already_submitted';
  end if;

  prior_ids := coalesce(existing.previous_admin_bank_ids, '{}'::bigint[]);
  if existing.admin_bank_id is not null
     and not (existing.admin_bank_id = any (prior_ids)) then
    prior_ids := prior_ids || array[existing.admin_bank_id];
  end if;

  -- Prefer an active account that is neither the one on screen nor an earlier one.
  select b.id, b.bank_name, b.account_name, b.account_number
  into picked_id, picked_bank_name, picked_account_name, picked_account_number
  from public.admin_banks b
  where lower(coalesce(b.status, '')) = 'active'
    and nullif(trim(b.bank_name), '') is not null
    and nullif(trim(b.account_name), '') is not null
    and nullif(trim(b.account_number), '') is not null
    and (existing.admin_bank_id is null or b.id <> existing.admin_bank_id)
    and not (b.id = any (prior_ids))
    and trim(b.account_number) is distinct from trim(existing.account_number)
  order by random()
  limit 1;

  if picked_id is null then
    -- Reuse an earlier account only when it is the only other active account.
    select b.id, b.bank_name, b.account_name, b.account_number
    into picked_id, picked_bank_name, picked_account_name, picked_account_number
    from public.admin_banks b
    where lower(coalesce(b.status, '')) = 'active'
      and nullif(trim(b.bank_name), '') is not null
      and nullif(trim(b.account_name), '') is not null
      and nullif(trim(b.account_number), '') is not null
      and (existing.admin_bank_id is null or b.id <> existing.admin_bank_id)
      and trim(b.account_number) is distinct from trim(existing.account_number)
    order by random()
    limit 1;
  end if;

  if picked_id is null then
    raise exception 'no_other_naira_account';
  end if;

  update public.exchange_naira_assignments a
  set
    admin_bank_id = picked_id,
    bank_name = picked_bank_name,
    account_name = picked_account_name,
    account_number = picked_account_number,
    previous_admin_bank_ids = array_remove(prior_ids, picked_id)
  where a.user_id = uid
    and a.transaction_key = p_transaction_key
    and a.exchange_reference is null;

  if not found then
    raise exception 'exchange_already_submitted';
  end if;

  bank_name := picked_bank_name;
  account_name := picked_account_name;
  account_number := picked_account_number;
  return next;
end;
$$;

revoke all on function public.replace_exchange_naira_account(text) from public, anon;
grant execute on function public.replace_exchange_naira_account(text) to authenticated;
