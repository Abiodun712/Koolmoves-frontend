export type RmbReceivingMethod = 'bank' | 'alipay' | 'wechat' | 'unspecified';

export type RmbReceivingLine = {
  label: string;
  value: string;
};

export type RmbReceivingSummary = {
  method: RmbReceivingMethod;
  methodLabel: string;
  lines: RmbReceivingLine[];
  qrUrl: string;
  qrLabel: string;
  showQr: boolean;
};

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function line(label: string, value: string): RmbReceivingLine {
  return { label, value: value || 'Not provided' };
}

/** How an exchange row should be shown to an admin. Legacy rows have no method. */
export function summarizeRmbReceiving(row: Record<string, unknown>): RmbReceivingSummary {
  const method = firstText(row.rmb_receive_method).toLowerCase();
  const bankName = firstText(row.bank_name);
  const recipient = firstText(row.recipient_name, row.account_name);
  const account = firstText(row.rmb_account_number, row.account_number);
  const qr = firstText(row.qr_code, row.receiver_image);

  if (method === 'bank') {
    return {
      method: 'bank',
      methodLabel: 'Bank account',
      lines: [
        line('Bank name', bankName),
        line('Account name', recipient),
        line('Account number', account),
      ],
      qrUrl: '',
      qrLabel: '',
      showQr: false,
    };
  }

  if (method === 'alipay') {
    return {
      method: 'alipay',
      methodLabel: 'Alipay',
      lines: [
        line('Recipient name', recipient),
        line('Alipay account', account),
      ],
      qrUrl: qr,
      qrLabel: 'Alipay QR code',
      showQr: true,
    };
  }

  if (method === 'wechat') {
    return {
      method: 'wechat',
      methodLabel: 'WeChat',
      lines: [
        line('Recipient name', recipient),
        line('WeChat ID or phone', account),
      ],
      qrUrl: qr,
      qrLabel: 'WeChat QR code',
      showQr: true,
    };
  }

  return {
    method: 'unspecified',
    methodLabel: 'Not specified',
    lines: [
      line('Bank / wallet', bankName),
      line('Recipient', recipient),
      line('Account / wallet ID', account),
    ],
    qrUrl: qr,
    qrLabel: 'QR code',
    showQr: Boolean(qr),
  };
}

export function rmbReceivingSearchText(row: Record<string, unknown>): string {
  const summary = summarizeRmbReceiving(row);
  return [
    summary.method,
    summary.methodLabel,
    ...summary.lines.flatMap((item) => [item.label, item.value === 'Not provided' ? '' : item.value]),
    summary.qrUrl ? summary.qrLabel : '',
  ].join(' ');
}
