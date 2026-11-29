/** Fields the exchange form must have before an exchange_requests row is created. */

export const NAIRA_ACCOUNT_MISSING =
  'Request the Naira account for this exchange before you submit. The account has to be shown on this form.';

export const PAYMENT_PROOF_MISSING =
  'Upload proof of payment before you submit. An empty file does not count.';

export const PAYMENT_PROOF_UPLOADING =
  'Wait until your proof of payment finishes uploading, then submit again.';

export const RMB_METHOD_MISSING =
  'Choose how you want to receive RMB: Bank account, Alipay, or WeChat.';

export const BANK_NAME_MISSING = 'Enter the bank name.';

export const BANK_ACCOUNT_NAME_MISSING = 'Enter the account name.';

export const BANK_ACCOUNT_NUMBER_MISSING = 'Enter the account number.';

export const ALIPAY_RECIPIENT_MISSING = 'Enter the recipient name for Alipay.';

export const ALIPAY_ACCOUNT_MISSING =
  'Enter the Alipay account. This can be a phone number, an email, or an Alipay ID. A QR code does not replace it.';

export const ALIPAY_QR_UPLOADING =
  'Wait until the Alipay QR code finishes uploading, then submit again.';

export const WECHAT_RECIPIENT_MISSING = 'Enter the recipient name for WeChat.';

export const WECHAT_ID_MISSING = 'Enter the WeChat ID or phone number.';

export const WECHAT_QR_MISSING = 'Upload the WeChat QR code.';

export const WECHAT_QR_UPLOADING =
  'Wait until the WeChat QR code finishes uploading, then submit again.';

/**
 * Stored in bank_name for Alipay and WeChat so a database that already
 * requires bank_name still accepts the row. The customer does not type this.
 * rmb_receive_method is the method they chose.
 */
export const ALIPAY_STORED_BANK_NAME = 'Alipay';
export const WECHAT_STORED_BANK_NAME = 'WeChat';

export type RmbReceiveMethod = 'bank' | 'alipay' | 'wechat';

export type ExchangeSubmitField =
  | 'nairaAccount'
  | 'paymentProof'
  | 'receiveMethod'
  | 'bankName'
  | 'bankAccountName'
  | 'bankAccountNumber'
  | 'alipayRecipientName'
  | 'alipayAccount'
  | 'alipayQr'
  | 'wechatRecipientName'
  | 'wechatId'
  | 'wechatQr';

export type ExchangeSubmitIssue = {
  field: ExchangeSubmitField;
  message: string;
};

export const EXCHANGE_SUBMIT_FIELD_ID: Record<ExchangeSubmitField, string> = {
  nairaAccount: 'request-naira-account',
  paymentProof: 'exchange-payment-proof',
  receiveMethod: 'exchange-rmb-method-bank',
  bankName: 'exchange-bank-name',
  bankAccountName: 'exchange-bank-account-name',
  bankAccountNumber: 'exchange-bank-account-number',
  alipayRecipientName: 'exchange-alipay-recipient',
  alipayAccount: 'exchange-alipay-account',
  alipayQr: 'exchange-alipay-qr',
  wechatRecipientName: 'exchange-wechat-recipient',
  wechatId: 'exchange-wechat-id',
  wechatQr: 'exchange-wechat-qr',
};

export type RmbReceivingDraft = {
  receiveMethod: RmbReceiveMethod | '';
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  alipayRecipientName: string;
  alipayAccount: string;
  alipayQrUrl: string;
  wechatRecipientName: string;
  wechatId: string;
  wechatQrUrl: string;
  qrUploadInProgress: boolean;
};

export type ExchangeSubmitDraft = RmbReceivingDraft & {
  nairaAccountShown: boolean;
  paymentProofUrl: string;
  paymentUploadInProgress: boolean;
};

function filled(value: string) {
  return value.trim();
}

function rmbIssues(draft: ExchangeSubmitDraft): ExchangeSubmitIssue[] {
  if (draft.receiveMethod === '') {
    return [{ field: 'receiveMethod', message: RMB_METHOD_MISSING }];
  }

  if (draft.receiveMethod === 'bank') {
    const issues: ExchangeSubmitIssue[] = [];
    if (!filled(draft.bankName)) issues.push({ field: 'bankName', message: BANK_NAME_MISSING });
    if (!filled(draft.bankAccountName)) {
      issues.push({ field: 'bankAccountName', message: BANK_ACCOUNT_NAME_MISSING });
    }
    if (!filled(draft.bankAccountNumber)) {
      issues.push({ field: 'bankAccountNumber', message: BANK_ACCOUNT_NUMBER_MISSING });
    }
    return issues;
  }

  if (draft.receiveMethod === 'alipay') {
    const issues: ExchangeSubmitIssue[] = [];
    if (!filled(draft.alipayRecipientName)) {
      issues.push({ field: 'alipayRecipientName', message: ALIPAY_RECIPIENT_MISSING });
    }
    if (!filled(draft.alipayAccount)) {
      issues.push({ field: 'alipayAccount', message: ALIPAY_ACCOUNT_MISSING });
    }
    if (draft.qrUploadInProgress) {
      issues.push({ field: 'alipayQr', message: ALIPAY_QR_UPLOADING });
    }
    return issues;
  }

  const issues: ExchangeSubmitIssue[] = [];
  if (!filled(draft.wechatRecipientName)) {
    issues.push({ field: 'wechatRecipientName', message: WECHAT_RECIPIENT_MISSING });
  }
  if (!filled(draft.wechatId)) issues.push({ field: 'wechatId', message: WECHAT_ID_MISSING });
  if (draft.qrUploadInProgress) {
    issues.push({ field: 'wechatQr', message: WECHAT_QR_UPLOADING });
  } else if (!filled(draft.wechatQrUrl)) {
    issues.push({ field: 'wechatQr', message: WECHAT_QR_MISSING });
  }
  return issues;
}

/**
 * The Naira account for this transaction must already be on screen.
 * Proof of payment must be a finished upload (a non-empty stored URL).
 * The customer chooses one RMB method. Only that method's fields are required.
 * An Alipay QR does not replace the Alipay account. A WeChat QR is required.
 * Values kept for another method are ignored.
 */
export function checkExchangeSubmit(
  draft: ExchangeSubmitDraft,
): { ok: true } | { ok: false; issues: ExchangeSubmitIssue[] } {
  const issues: ExchangeSubmitIssue[] = [];

  if (!draft.nairaAccountShown) {
    issues.push({ field: 'nairaAccount', message: NAIRA_ACCOUNT_MISSING });
  }

  if (draft.paymentUploadInProgress) {
    issues.push({ field: 'paymentProof', message: PAYMENT_PROOF_UPLOADING });
  } else if (!filled(draft.paymentProofUrl)) {
    issues.push({ field: 'paymentProof', message: PAYMENT_PROOF_MISSING });
  }

  issues.push(...rmbIssues(draft));

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true };
}

/** Columns for the chosen method only. Other methods' drafts are left out. */
export function rmbReceivingPayload(draft: RmbReceivingDraft): Record<string, string> {
  if (draft.receiveMethod === 'bank') {
    return {
      rmb_receive_method: 'bank',
      bank_name: draft.bankName.trim(),
      recipient_name: draft.bankAccountName.trim(),
      rmb_account_number: draft.bankAccountNumber.trim(),
    };
  }

  if (draft.receiveMethod === 'alipay') {
    const payload: Record<string, string> = {
      rmb_receive_method: 'alipay',
      bank_name: ALIPAY_STORED_BANK_NAME,
      recipient_name: draft.alipayRecipientName.trim(),
      rmb_account_number: draft.alipayAccount.trim(),
    };
    const qr = draft.alipayQrUrl.trim();
    if (qr) payload.qr_code = qr;
    return payload;
  }

  if (draft.receiveMethod === 'wechat') {
    return {
      rmb_receive_method: 'wechat',
      bank_name: WECHAT_STORED_BANK_NAME,
      recipient_name: draft.wechatRecipientName.trim(),
      rmb_account_number: draft.wechatId.trim(),
      qr_code: draft.wechatQrUrl.trim(),
    };
  }

  return {};
}
