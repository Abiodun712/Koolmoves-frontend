import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_NUMBER_MISSING,
  BANK_NAME_MISSING,
  NAIRA_ACCOUNT_MISSING,
  PAYMENT_PROOF_MISSING,
  PAYMENT_PROOF_UPLOADING,
  RECIPIENT_NAME_MISSING,
  checkExchangeSubmit,
  type ExchangeSubmitDraft,
} from './exchangeSubmitRequirements';

const ready: ExchangeSubmitDraft = {
  nairaAccountShown: true,
  paymentProofUrl: 'https://cdn.example/receipt.png',
  paymentUploadInProgress: false,
  bankName: 'Alipay',
  recipientName: 'Ada Chen',
  accountNumber: 'ALI123456',
};

describe('checkExchangeSubmit', () => {
  it('blocks a submit that has no revealed Naira account', () => {
    const result = checkExchangeSubmit({ ...ready, nairaAccountShown: false });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual(['nairaAccount']);
    expect(result.issues[0]?.message).toBe(NAIRA_ACCOUNT_MISSING);
  });

  it('reports a missing Naira account before the receipt and RMB fields', () => {
    const result = checkExchangeSubmit({
      ...ready,
      nairaAccountShown: false,
      paymentProofUrl: '',
      bankName: '',
      recipientName: '',
      accountNumber: '',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual([
      'nairaAccount',
      'paymentProof',
      'bankName',
      'recipientName',
      'accountNumber',
    ]);
  });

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

  it('accepts a submit when a Naira account is shown with the receipt and RMB receiving details', () => {
    expect(checkExchangeSubmit(ready)).toEqual({ ok: true });
  });
});
