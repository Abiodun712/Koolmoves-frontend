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
