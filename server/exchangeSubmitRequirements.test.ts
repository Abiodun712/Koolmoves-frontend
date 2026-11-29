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

describe('exchange request RMB receiving method SQL', () => {
  const sql = readFileSync(
    resolve(root, 'supabase/exchange_request_rmb_receive_method.sql'),
    'utf8',
  );
  const normalized = sql.toLowerCase();

  it('rejects a new insert that is missing the method or that method’s required details', () => {
    expect(normalized).toContain('add column if not exists rmb_receive_method');
    expect(normalized).toContain('before insert on public.exchange_requests');
    expect(normalized).not.toContain('before insert or update');
    expect(normalized).not.toContain('update public.exchange_requests');
    expect(normalized).not.toContain('delete from public.exchange_requests');
    expect(normalized).not.toContain('drop table');
    expect(normalized).not.toContain('drop trigger if exists exchange_requests_require_receipt_and_rmb');
    expect(normalized).not.toContain('drop trigger if exists exchange_requests_require_naira_assignment');
    expect(normalized).not.toContain('create or replace function public.exchange_requests_require_receipt_and_rmb');
    expect(normalized).not.toContain('create or replace function public.request_exchange_naira_account');
    expect(normalized).not.toContain('create or replace function public.replace_exchange_naira_account');
    expect(sql).toContain('Exchange request requires a proof of payment receipt');
    expect(sql).toContain('Exchange request requires an RMB receiving method: bank, alipay, or wechat');

    const bankAt = normalized.indexOf("method = 'bank'");
    const alipayAt = normalized.indexOf("method = 'alipay'");
    const wechatAt = normalized.indexOf("method = 'wechat'");
    expect(bankAt).toBeGreaterThan(-1);
    expect(alipayAt).toBeGreaterThan(bankAt);
    expect(wechatAt).toBeGreaterThan(alipayAt);

    const bankBlock = normalized.slice(bankAt, alipayAt);
    expect(bankBlock).toContain('new.bank_name');
    expect(bankBlock).toContain('new.recipient_name');
    expect(bankBlock).toContain('new.rmb_account_number');
    expect(bankBlock).toContain('new.qr_code');
    expect(sql).toContain('Exchange request requires bank receiving details: bank name, account name, and account number');
    expect(sql).toContain('Exchange request rejects a QR code for a bank account');

    const alipayBlock = normalized.slice(alipayAt, wechatAt);
    expect(alipayBlock).not.toContain('new.qr_code');
    expect(alipayBlock).toContain('new.recipient_name');
    expect(alipayBlock).toContain('new.rmb_account_number');
    expect(alipayBlock).toContain("'alipay'");
    expect(sql).toContain(
      'Exchange request requires Alipay receiving details: recipient name and Alipay account. A QR code does not replace the Alipay account',
    );

    const wechatBlock = normalized.slice(wechatAt);
    const qrAt = wechatBlock.indexOf('new.qr_code');
    const raiseAt = wechatBlock.indexOf('exchange request requires wechat receiving details');
    expect(qrAt).toBeGreaterThan(-1);
    expect(raiseAt).toBeGreaterThan(qrAt);
    expect(wechatBlock).toContain('new.recipient_name');
    expect(wechatBlock).toContain('new.rmb_account_number');
    expect(wechatBlock).toContain("'wechat'");
    expect(sql).toContain(
      'Exchange request requires WeChat receiving details: recipient name, WeChat ID or phone, and QR code',
    );
  });
});
