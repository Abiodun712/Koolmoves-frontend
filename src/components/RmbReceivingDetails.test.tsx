import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { RmbReceivingDetails, RmbReceivingQrLink } from './RmbReceivingDetails';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function render(node: ReactNode) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(node);
  });
}

describe('RmbReceivingDetails', () => {
  it('shows the WeChat method, the ID, and the QR link', async () => {
    await render(
      <>
        <RmbReceivingDetails
          variant="panel"
          request={{
            rmb_receive_method: 'wechat',
            recipient_name: 'Wei Chen',
            rmb_account_number: 'wei_chen',
            qr_code: 'https://cdn.example/wechat.png',
          }}
        />
        <RmbReceivingQrLink
          request={{
            rmb_receive_method: 'wechat',
            qr_code: 'https://cdn.example/wechat.png',
          }}
          className="qr-link"
        />
      </>,
    );
    expect(container?.querySelector('[data-testid="rmb-receiving-method"]')?.textContent).toBe('WeChat');
    expect(container?.textContent).toContain('Wei Chen');
    expect(container?.textContent).toContain('wei_chen');
    expect(container?.textContent).toContain('WeChat ID or phone');
    const links = container?.querySelectorAll('[data-testid="rmb-receiving-qr"], [data-testid="rmb-receiving-qr-link"]');
    expect(links?.length).toBe(2);
    expect((links?.[0] as HTMLAnchorElement).getAttribute('href')).toBe('https://cdn.example/wechat.png');
  });

  it('does not show a QR for a bank account', async () => {
    await render(
      <RmbReceivingDetails
        variant="table"
        request={{
          rmb_receive_method: 'bank',
          bank_name: 'ICBC',
          recipient_name: 'Li Wei',
          rmb_account_number: '622200123456',
          qr_code: 'https://cdn.example/leftover.png',
        }}
      />,
    );
    expect(container?.textContent).toContain('Bank account');
    expect(container?.textContent).toContain('ICBC');
    expect(container?.textContent).toContain('622200123456');
    expect(container?.querySelector('[data-testid="rmb-receiving-qr"]')).toBeNull();
    expect(container?.textContent).not.toContain('leftover.png');
  });

  it('says when an Alipay QR was not uploaded', async () => {
    await render(
      <RmbReceivingDetails
        variant="panel"
        request={{
          rmb_receive_method: 'alipay',
          recipient_name: 'Ada Chen',
          rmb_account_number: 'ada@example.com',
        }}
      />,
    );
    expect(container?.textContent).toContain('Alipay account');
    expect(container?.textContent).toContain('ada@example.com');
    expect(container?.querySelector('[data-testid="rmb-receiving-qr-missing"]')?.textContent).toBe('No QR code uploaded');
  });
});
