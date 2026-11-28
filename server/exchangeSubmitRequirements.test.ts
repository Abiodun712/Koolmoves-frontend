import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('exchange receipt and RMB receiving SQL', () => {
  const sql = readFileSync(
    resolve(root, 'supabase/exchange_request_requires_receipt_and_rmb.sql'),
    'utf8',
  );
  const normalized = sql.toLowerCase();

  it('rejects a new insert that has no receipt or incomplete RMB receiving details', () => {
    expect(normalized).toContain('before insert on public.exchange_requests');
    expect(normalized).not.toContain('before insert or update');
    expect(normalized).toContain('nullif(btrim(coalesce(new.receipts');
    expect(normalized).toContain('new.bank_name');
    expect(normalized).toContain('new.recipient_name');
    expect(normalized).toContain('new.rmb_account_number');
    expect(sql).toContain('Exchange request requires a proof of payment receipt');
    expect(sql).toContain(
      'Exchange request requires RMB receiving details: bank or wallet name, recipient name, and account number',
    );
    expect(normalized).toContain('add column if not exists recipient_name');
    expect(normalized).toContain('add column if not exists rmb_account_number');
    expect(normalized).not.toContain('drop table if exists public.exchange_requests');
    expect(normalized).not.toContain('delete from public.exchange_requests');
  });
});

describe('exchange request requires a Naira assignment SQL', () => {
  const sql = readFileSync(
    resolve(root, 'supabase/exchange_request_requires_naira_account.sql'),
    'utf8',
  );
  const normalized = sql.toLowerCase();

  it('rejects a new insert that has no matching Naira assignment for that customer and transaction', () => {
    expect(normalized).toContain('before insert on public.exchange_requests');
    expect(normalized).not.toContain('before insert or update');
    expect(normalized).toContain('add column if not exists transaction_key');
    expect(normalized).toContain('from public.exchange_naira_assignments');
    expect(normalized).toContain('a.user_id = new.user_id');
    expect(normalized).toContain('a.transaction_key = new.transaction_key');
    expect(normalized).toContain('a.bank_name');
    expect(normalized).toContain('a.account_name');
    expect(normalized).toContain('a.account_number');
    expect(sql).toContain(
      'Exchange request requires a requested Naira account for this customer and transaction',
    );
    expect(normalized).not.toContain('create or replace function public.request_exchange_naira_account');
    expect(normalized).not.toContain('create or replace function public.replace_exchange_naira_account');
    expect(normalized).not.toContain('drop trigger if exists exchange_requests_require_receipt_and_rmb');
    expect(normalized).not.toContain('drop table');
    expect(normalized).not.toContain('delete from public.exchange_requests');
    expect(normalized).not.toContain('delete from public.exchange_naira_assignments');
  });
});
