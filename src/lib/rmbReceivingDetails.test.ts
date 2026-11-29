import { describe, expect, it } from 'vitest';
import { rmbReceivingSearchText, summarizeRmbReceiving } from './rmbReceivingDetails';

describe('summarizeRmbReceiving', () => {
  it('shows bank name, account name, and account number, and hides a QR', () => {
    const summary = summarizeRmbReceiving({
      rmb_receive_method: 'bank',
      bank_name: 'ICBC',
      recipient_name: 'Li Wei',
      rmb_account_number: '622200123456',
      qr_code: 'https://cdn.example/leftover.png',
    });
    expect(summary.methodLabel).toBe('Bank account');
    expect(summary.lines).toEqual([
      { label: 'Bank name', value: 'ICBC' },
      { label: 'Account name', value: 'Li Wei' },
      { label: 'Account number', value: '622200123456' },
    ]);
    expect(summary.showQr).toBe(false);
  });

  it('shows the Alipay account and the QR when one was uploaded', () => {
    const summary = summarizeRmbReceiving({
      rmb_receive_method: 'alipay',
      bank_name: 'Alipay',
      recipient_name: 'Ada Chen',
      rmb_account_number: 'ada@example.com',
      qr_code: 'https://cdn.example/alipay.png',
    });
    expect(summary.methodLabel).toBe('Alipay');
    expect(summary.lines.map((line) => line.value)).toEqual(['Ada Chen', 'ada@example.com']);
    expect(summary.showQr).toBe(true);
    expect(summary.qrUrl).toBe('https://cdn.example/alipay.png');
    expect(summary.qrLabel).toBe('Alipay QR code');
  });

  it('shows a WeChat QR stored on the older receiver image column', () => {
    const summary = summarizeRmbReceiving({
      rmb_receive_method: 'WeChat',
      recipient_name: 'Wei Chen',
      rmb_account_number: '+86 138 0000 0000',
      receiver_image: 'https://cdn.example/wechat.png',
    });
    expect(summary.method).toBe('wechat');
    expect(summary.lines[1]).toEqual({ label: 'WeChat ID or phone', value: '+86 138 0000 0000' });
    expect(summary.qrUrl).toBe('https://cdn.example/wechat.png');
    expect(summary.showQr).toBe(true);
  });

  it('keeps an older row readable when no method was stored', () => {
    const summary = summarizeRmbReceiving({
      bank_name: 'Alipay',
      recipient_name: 'Ada Chen',
      rmb_account_number: 'ALI123456',
      account_number: '999',
      qr_code: 'https://cdn.example/old.png',
    });
    expect(summary.method).toBe('unspecified');
    expect(summary.methodLabel).toBe('Not specified');
    expect(summary.lines).toEqual([
      { label: 'Bank / wallet', value: 'Alipay' },
      { label: 'Recipient', value: 'Ada Chen' },
      { label: 'Account / wallet ID', value: 'ALI123456' },
    ]);
    expect(summary.qrUrl).toBe('https://cdn.example/old.png');
    expect(rmbReceivingSearchText({
      bank_name: 'Alipay',
      recipient_name: 'Ada Chen',
      rmb_account_number: 'ALI123456',
    })).toContain('ALI123456');
  });
});
