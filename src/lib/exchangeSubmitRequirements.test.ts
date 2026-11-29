import { describe, expect, it } from 'vitest';
import {
  ALIPAY_ACCOUNT_MISSING,
  ALIPAY_QR_UPLOADING,
  ALIPAY_RECIPIENT_MISSING,
  ALIPAY_STORED_BANK_NAME,
  BANK_ACCOUNT_NAME_MISSING,
  BANK_ACCOUNT_NUMBER_MISSING,
  BANK_NAME_MISSING,
  NAIRA_ACCOUNT_MISSING,
  PAYMENT_PROOF_MISSING,
  PAYMENT_PROOF_UPLOADING,
  RMB_METHOD_MISSING,
  WECHAT_ID_MISSING,
  WECHAT_QR_MISSING,
  WECHAT_QR_UPLOADING,
  WECHAT_RECIPIENT_MISSING,
  WECHAT_STORED_BANK_NAME,
  checkExchangeSubmit,
  rmbReceivingPayload,
  type ExchangeSubmitDraft,
} from './exchangeSubmitRequirements';

const ready: ExchangeSubmitDraft = {
  nairaAccountShown: true,
  paymentProofUrl: 'https://cdn.example/receipt.png',
  paymentUploadInProgress: false,
  receiveMethod: 'alipay',
  bankName: 'ICBC',
  bankAccountName: 'Li Wei',
  bankAccountNumber: '622200123456',
  alipayRecipientName: 'Ada Chen',
  alipayAccount: 'ada@example.com',
  alipayQrUrl: '',
  wechatRecipientName: 'Wei Chen',
  wechatId: 'wei_chen',
  wechatQrUrl: 'https://cdn.example/wechat-qr.png',
  qrUploadInProgress: false,
};

describe('checkExchangeSubmit', () => {
  it('blocks a submit that has no revealed Naira account', () => {
    const result = checkExchangeSubmit({ ...ready, nairaAccountShown: false });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual(['nairaAccount']);
    expect(result.issues[0]?.message).toBe(NAIRA_ACCOUNT_MISSING);
  });

  it('reports a missing Naira account before the receipt and the receiving method', () => {
    const result = checkExchangeSubmit({
      ...ready,
      nairaAccountShown: false,
      paymentProofUrl: '',
      receiveMethod: '',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.field)).toEqual([
      'nairaAccount',
      'paymentProof',
      'receiveMethod',
    ]);
    expect(result.issues[2]?.message).toBe(RMB_METHOD_MISSING);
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

  it('blocks when no receiving method is chosen and ignores hidden method fields', () => {
    const result = checkExchangeSubmit({ ...ready, receiveMethod: '' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toEqual([{ field: 'receiveMethod', message: RMB_METHOD_MISSING }]);
  });

  it('blocks when bank fields are missing and does not ask for a QR code', () => {
    const result = checkExchangeSubmit({
      ...ready,
      receiveMethod: 'bank',
      bankName: ' ',
      bankAccountName: '',
      bankAccountNumber: '',
      qrUploadInProgress: true,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.message)).toEqual([
      BANK_NAME_MISSING,
      BANK_ACCOUNT_NAME_MISSING,
      BANK_ACCOUNT_NUMBER_MISSING,
    ]);
  });

  it('blocks an Alipay submit that has a QR but no Alipay account', () => {
    const result = checkExchangeSubmit({
      ...ready,
      alipayRecipientName: '',
      alipayAccount: '  ',
      alipayQrUrl: 'https://cdn.example/alipay-qr.png',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.message)).toEqual([
      ALIPAY_RECIPIENT_MISSING,
      ALIPAY_ACCOUNT_MISSING,
    ]);
  });

  it('blocks while an optional Alipay QR is still uploading', () => {
    const result = checkExchangeSubmit({ ...ready, qrUploadInProgress: true });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toEqual([{ field: 'alipayQr', message: ALIPAY_QR_UPLOADING }]);
  });

  it('blocks a WeChat submit that has no QR code', () => {
    const result = checkExchangeSubmit({
      ...ready,
      receiveMethod: 'wechat',
      wechatQrUrl: ' ',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.message)).toEqual([WECHAT_QR_MISSING]);
  });

  it('blocks WeChat when the recipient, ID, and QR are missing, QR upload included', () => {
    const result = checkExchangeSubmit({
      ...ready,
      receiveMethod: 'wechat',
      wechatRecipientName: '',
      wechatId: '',
      wechatQrUrl: '',
      qrUploadInProgress: true,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.message)).toEqual([
      WECHAT_RECIPIENT_MISSING,
      WECHAT_ID_MISSING,
      WECHAT_QR_UPLOADING,
    ]);
  });

  it('accepts Alipay without a QR even when bank and WeChat drafts are filled', () => {
    expect(checkExchangeSubmit(ready)).toEqual({ ok: true });
  });

  it('accepts a bank account without a QR', () => {
    expect(checkExchangeSubmit({
      ...ready,
      receiveMethod: 'bank',
      alipayAccount: '',
      wechatQrUrl: '',
    })).toEqual({ ok: true });
  });

  it('accepts WeChat when the recipient, ID, and QR are present', () => {
    expect(checkExchangeSubmit({ ...ready, receiveMethod: 'wechat' })).toEqual({ ok: true });
  });
});

describe('rmbReceivingPayload', () => {
  it('sends only the bank fields and leaves out QR codes and wallet drafts', () => {
    expect(rmbReceivingPayload({ ...ready, receiveMethod: 'bank' })).toEqual({
      rmb_receive_method: 'bank',
      bank_name: 'ICBC',
      recipient_name: 'Li Wei',
      rmb_account_number: '622200123456',
    });
  });

  it('sends the Alipay account and omits a blank QR and the bank account number', () => {
    expect(rmbReceivingPayload(ready)).toEqual({
      rmb_receive_method: 'alipay',
      bank_name: ALIPAY_STORED_BANK_NAME,
      recipient_name: 'Ada Chen',
      rmb_account_number: 'ada@example.com',
    });
  });

  it('keeps an optional Alipay QR without dropping the Alipay account', () => {
    expect(rmbReceivingPayload({ ...ready, alipayQrUrl: ' https://cdn.example/alipay.png ' })).toEqual({
      rmb_receive_method: 'alipay',
      bank_name: ALIPAY_STORED_BANK_NAME,
      recipient_name: 'Ada Chen',
      rmb_account_number: 'ada@example.com',
      qr_code: 'https://cdn.example/alipay.png',
    });
  });

  it('sends WeChat details and does not send the bank name the customer typed earlier', () => {
    expect(rmbReceivingPayload({ ...ready, receiveMethod: 'wechat' })).toEqual({
      rmb_receive_method: 'wechat',
      bank_name: WECHAT_STORED_BANK_NAME,
      recipient_name: 'Wei Chen',
      rmb_account_number: 'wei_chen',
      qr_code: 'https://cdn.example/wechat-qr.png',
    });
  });
});
