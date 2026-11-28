import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_NUMBER_MISSING,
  BANK_NAME_MISSING,
  PAYMENT_PROOF_MISSING,
  PAYMENT_PROOF_UPLOADING,
  RECIPIENT_NAME_MISSING,
  checkExchangeSubmit,
  type ExchangeSubmitDraft,
} from './exchangeSubmitRequirements';

const ready: ExchangeSubmitDraft = {
  paymentProofUrl: 'https://cdn.example/receipt.png',
  paymentUploadInProgress: false,
  bankName: 'Alipay',
  recipientName: 'Ada Chen',
  accountNumber: 'ALI123456',
};

describe('checkExchangeSubmit', () => {
  it('blocks a submit that has no uploaded proof of payment', () => {
    const result = checkExchangeSubmit({ ...ready, paymentProofUrl: '   ' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual(['paymentProof']);
    expect(result.issues[0]?.message).toBe(PAYMENT_PROOF_MISSING);
  });

  it('blocks while the receipt upload is still in progress', () => {
    const result = checkExchangeSubmit({
      ...ready,
      paymentProofUrl: '',
      paymentUploadInProgress: true,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]).toEqual({ field: 'paymentProof', message: PAYMENT_PROOF_UPLOADING });
  });

  it('blocks when RMB receiving details are missing', () => {
    const result = checkExchangeSubmit({
      ...ready,
      bankName: '',
      recipientName: '',
      accountNumber: '',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.message)).toEqual([
      BANK_NAME_MISSING,
      RECIPIENT_NAME_MISSING,
      ACCOUNT_NUMBER_MISSING,
    ]);
  });

  it('blocks when RMB receiving details are only partly filled', () => {
    const result = checkExchangeSubmit({
      ...ready,
      bankName: '  ',
      accountNumber: '',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual(['bankName', 'accountNumber']);
  });

  it('accepts a submit when the receipt and all RMB receiving details are present', () => {
    expect(checkExchangeSubmit(ready)).toEqual({ ok: true });
  });
});
