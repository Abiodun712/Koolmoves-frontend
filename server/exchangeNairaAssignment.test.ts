import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('exchange Naira assignment SQL', () => {
  const sql = readFileSync(resolve(root, 'supabase/exchange_naira_assignment.sql'), 'utf8').toLowerCase();

  it('stores one random active admin bank and returns that same account later', () => {
    const existingLookup = sql.indexOf('a.transaction_key = p_transaction_key');
    const randomPick = sql.indexOf('order by random()');
    expect(existingLookup).toBeGreaterThan(-1);
    expect(randomPick).toBeGreaterThan(existingLookup);
    expect(sql).toContain('limit 1');
    expect(sql).toContain("lower(coalesce(b.status, '')) = 'active'");
    expect(sql).toContain('from public.admin_banks');
    expect(sql).not.toContain('from public.bank_accounts');
    expect(sql).toContain('on conflict (user_id, transaction_key) do nothing');
    expect(sql).toContain('security definer');
    expect(sql).toContain('user_id = auth.uid()');
    expect(sql).toContain('revoke all on function public.request_exchange_naira_account(text) from public, anon');
    expect(sql).toContain('grant execute on function public.request_exchange_naira_account(text) to authenticated');
    expect(sql).not.toContain('using (true)');
    expect(sql).not.toContain('drop table if exists public.exchange_requests');
    expect(sql).not.toContain('drop table if exists public.admin_banks');
    expect(sql).not.toContain('0123456789');
  });
});

describe('exchange screen boundaries', () => {
  const dashboard = readFileSync(resolve(root, 'src/components/UserDashboard.tsx'), 'utf8');

  it('does not list the company account pool and still uploads the Naira receipt', () => {
    expect(dashboard).not.toContain("from('admin_banks')");
    expect(dashboard).not.toContain('0123456789');
    expect(dashboard).not.toContain('9876543210');
    expect(dashboard).toContain('Upload Proof of Payment');
    expect(dashboard).toContain('payload.receipts = paymentProof');
    expect(dashboard).toContain('EXCHANGE_RECEIPT_BUCKET');
    expect(dashboard).toContain("from('payment-receipts')");
    expect(dashboard).not.toContain("from('receipts')");
    expect(dashboard).toContain('NairaAccountRequest');
    expect(dashboard).toContain('replaceExchangeNairaAccount');
    expect(dashboard).toContain('onRequestAnother={requestAnotherNairaAccount}');
  });
});

describe('exchange Naira replacement SQL', () => {
  const sql = readFileSync(resolve(root, 'supabase/exchange_naira_replace_account.sql'), 'utf8').toLowerCase();
  const original = readFileSync(resolve(root, 'supabase/exchange_naira_assignment.sql'), 'utf8').toLowerCase();

  it('updates the stored account for the same customer and transaction', () => {
    expect(sql).toContain('create or replace function public.replace_exchange_naira_account(p_transaction_key text)');
    expect(sql).toContain('security definer');
    expect(sql).toContain('set search_path = public');
    expect(sql).toContain('a.user_id = uid');
    expect(sql).toContain('a.transaction_key = p_transaction_key');
    expect(sql).toContain('update public.exchange_naira_assignments');
    expect(sql).toContain('previous_admin_bank_ids = array_remove(prior_ids, picked_id)');
    expect(sql).not.toContain('insert into public.exchange_naira_assignments');
    expect(sql).not.toContain('delete from public.exchange_naira_assignments');
    expect(sql).not.toContain('create or replace function public.request_exchange_naira_account');
    expect(original).not.toContain('replace_exchange_naira_account');
  });

  it('does not reselect the account just shown and prefers skipping earlier ones', () => {
    expect(sql.split('b.id <> existing.admin_bank_id').length - 1).toBe(2);
    expect(sql.split('not (b.id = any (prior_ids))').length - 1).toBe(1);
    expect(sql.split("lower(coalesce(b.status, '')) = 'active'").length - 1).toBe(2);
    expect(sql.split('trim(b.account_number) is distinct from trim(existing.account_number)').length - 1).toBe(2);
    expect(sql.split('order by random()').length - 1).toBe(2);
    expect(sql).toContain('limit 1');
    expect(sql).toContain('from public.admin_banks');
    expect(sql).not.toContain('from public.bank_accounts');
  });

  it('leaves the current assignment in place when no other account exists', () => {
    const raiseAt = sql.indexOf("raise exception 'no_other_naira_account'");
    const updateAt = sql.indexOf('update public.exchange_naira_assignments');
    expect(raiseAt).toBeGreaterThan(-1);
    expect(updateAt).toBeGreaterThan(raiseAt);
    expect(sql.indexOf("raise exception 'exchange_already_submitted'")).toBeGreaterThan(-1);
    expect(sql.indexOf("raise exception 'exchange_already_submitted'")).toBeLessThan(updateAt);
  });

  it('does not open the company account pool to customers', () => {
    expect(sql).not.toContain('drop table');
    expect(sql).not.toContain('using (true)');
    expect(sql).toContain('revoke all on function public.replace_exchange_naira_account(text) from public, anon');
    expect(sql).toContain('grant execute on function public.replace_exchange_naira_account(text) to authenticated');
    expect(sql).not.toContain('grant select on table public.admin_banks');
    expect(sql).not.toContain('0123456789');
  });
});
