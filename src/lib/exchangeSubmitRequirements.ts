/** Fields the exchange form must have before an exchange_requests row is created. */

export const NAIRA_ACCOUNT_MISSING =
  'Request the Naira account for this exchange before you submit. The account has to be shown on this form.';

export const PAYMENT_PROOF_MISSING =
  'Upload proof of payment before you submit. An empty file does not count.';

export const PAYMENT_PROOF_UPLOADING =
  'Wait until your proof of payment finishes uploading, then submit again.';

export const BANK_NAME_MISSING =
  'Enter the bank or wallet name for your RMB account (for example ICBC, Alipay, or WeChat).';

export const RECIPIENT_NAME_MISSING =
  'Enter the recipient name on the RMB account.';

export const ACCOUNT_NUMBER_MISSING =
  'Enter the RMB account, wallet ID, phone, or card number.';

export type ExchangeSubmitField =
  | 'nairaAccount'
  | 'paymentProof'
  | 'bankName'
  | 'recipientName'
  | 'accountNumber';

export type ExchangeSubmitIssue = {
  field: ExchangeSubmitField;
  message: string;
};

export const EXCHANGE_SUBMIT_FIELD_ID: Record<ExchangeSubmitField, string> = {
  nairaAccount: 'request-naira-account',
  paymentProof: 'exchange-payment-proof',
  bankName: 'exchange-bank-name',
  recipientName: 'exchange-recipient-name',
  accountNumber: 'exchange-rmb-account',
};

export type ExchangeSubmitDraft = {
  nairaAccountShown: boolean;
  paymentProofUrl: string;
  paymentUploadInProgress: boolean;
  bankName: string;
  recipientName: string;
  accountNumber: string;
};

function filled(value: string) {
  return value.trim();
}

/**
 * The Naira account for this transaction must already be on screen.
 * Proof of payment must be a finished upload (a non-empty stored URL), not an empty file input.
 * RMB receiving details are the bank or wallet name, recipient name, and account number together.
 * The optional QR upload does not replace those fields: the form has no payout-method choice.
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

  if (!filled(draft.bankName)) {
    issues.push({ field: 'bankName', message: BANK_NAME_MISSING });
  }
  if (!filled(draft.recipientName)) {
    issues.push({ field: 'recipientName', message: RECIPIENT_NAME_MISSING });
  }
  if (!filled(draft.accountNumber)) {
    issues.push({ field: 'accountNumber', message: ACCOUNT_NUMBER_MISSING });
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true };
}
