import { describe, expect, it, vi } from 'vitest';
import {
  EXCHANGE_RECEIPT_BUCKET,
  EXCHANGE_RECEIPT_SIGNED_SECONDS,
  classifyExchangeReceipt,
  exchangeReceiptFileName,
  exchangeReceiptObjectPath,
  openExchangeReceipt,
} from './exchangeReceipts';

describe('exchange receipt storage', () => {
  it('keeps a legacy public URL and signs a private object path for one hour', async () => {
    expect(classifyExchangeReceipt('https://cdn.example/payment-receipts/old.png')).toEqual({
      kind: 'public-url',
      href: 'https://cdn.example/payment-receipts/old.png',
    });
    expect(classifyExchangeReceipt('user-1/naira/1-abc.png')).toEqual({
      kind: 'object-path',
      path: 'user-1/naira/1-abc.png',
    });
    expect(classifyExchangeReceipt('receipts/fallback.png')).toBeNull();
    expect(classifyExchangeReceipt('../secret.png')).toBeNull();

    const createSignedUrl = vi.fn(async (path: string, expiresIn: number) => ({
      data: { signedUrl: `https://signed.example/${expiresIn}/${path}` },
      error: null,
    }));
    const storage = { from: vi.fn(() => ({ createSignedUrl })) };
    await expect(openExchangeReceipt(storage, ' https://cdn.example/old.png ')).resolves.toBe('https://cdn.example/old.png');
    await expect(openExchangeReceipt(storage, 'user-1/rmb/proof.png')).resolves.toBe(
      `https://signed.example/${EXCHANGE_RECEIPT_SIGNED_SECONDS}/user-1/rmb/proof.png`,
    );
    expect(storage.from).toHaveBeenCalledTimes(1);
    expect(storage.from).toHaveBeenCalledWith(EXCHANGE_RECEIPT_BUCKET);
    expect(createSignedUrl).toHaveBeenCalledWith('user-1/rmb/proof.png', EXCHANGE_RECEIPT_SIGNED_SECONDS);
    expect(EXCHANGE_RECEIPT_SIGNED_SECONDS).toBe(3600);
  });

  it('builds one owner path and does not name a fallback bucket', () => {
    expect(exchangeReceiptObjectPath('user-1', 'naira', exchangeReceiptFileName('Receipt.PNG', 10, 0.5))).toBe(
      'user-1/naira/10-89oqgw.png',
    );
    expect(exchangeReceiptObjectPath('user-1', 'rmb', 'proof.png')).toBe('user-1/rmb/proof.png');
    expect(exchangeReceiptObjectPath('../user', 'naira', 'proof.png')).toBeNull();
    expect(exchangeReceiptObjectPath('user-1', 'naira', '../proof.png')).toBeNull();
    expect(EXCHANGE_RECEIPT_BUCKET).toBe('exchange-payment-receipts');
    expect(EXCHANGE_RECEIPT_BUCKET).not.toBe('receipts');
    expect(EXCHANGE_RECEIPT_BUCKET).not.toBe('payment-receipts');
  });
});
