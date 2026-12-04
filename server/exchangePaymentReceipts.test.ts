import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('exchange payment receipt SQL', () => {
  const sql = readFileSync(resolve(root, 'supabase/exchange_payment_receipts.sql'), 'utf8').toLowerCase();

  it('adds one private bucket and does not reopen the company account pool', () => {
    expect(sql).toContain("values ('exchange-payment-receipts', 'exchange-payment-receipts', false)");
    expect(sql).toContain('on conflict (id) do update set public = false');
    expect(sql).toContain("bucket_id = 'exchange-payment-receipts'");
    expect(sql).toContain("split_part(name, '/', 1) = auth.uid()::text");
    expect(sql).toContain("split_part(name, '/', 2) = 'naira'");
    expect(sql).toContain("p.role = 'admin'");
    expect(sql).not.toContain("bucket_id = 'payment-receipts'");
    expect(sql).not.toContain("values ('payment-receipts'");
    expect(sql).not.toContain("bucket_id = 'receipts'");
    expect(sql).not.toContain('from public.admin_banks');
    expect(sql).not.toContain('grant select on table public.admin_banks');
    expect(sql).not.toContain('drop table');
    expect(sql).not.toContain('using (true)');
    expect(sql).toContain('do not apply it before merge');
  });
});

describe('admin bank screen stays off the customer path', () => {
  const app = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
  const dashboard = readFileSync(resolve(root, 'src/components/UserDashboard.tsx'), 'utf8');
  const banks = readFileSync(resolve(root, 'src/components/AdminBanks.tsx'), 'utf8');
  const admin = readFileSync(resolve(root, 'src/components/AdminDashboard.tsx'), 'utf8');

  it('routes admins to admin_banks and leaves the unused bank_accounts screen unwired', () => {
    expect(app).toContain('path="/admin/banks"');
    expect(app).toContain('AdminBanks');
    expect(app).not.toContain('BankAccounts');
    expect(banks).toContain("ADMIN_BANKS_TABLE");
    expect(banks).not.toContain('bank_accounts');
    expect(banks).not.toContain('is_admin');
    expect(dashboard).not.toContain("from('admin_banks')");
    expect(dashboard).not.toContain('AdminBanks');
    expect(admin).toContain("from('exchange_naira_assignments')");
    expect(admin).not.toContain('transaction_ref');
    expect(admin).not.toContain('getPublicUrl');
    expect(admin).toContain('parsePublishedExchangeRate');
    expect(admin).toContain('EXCHANGE_RECEIPT_BUCKET');
  });
});
