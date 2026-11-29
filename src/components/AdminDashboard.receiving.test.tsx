import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminDashboard from './AdminDashboard';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wechatRequest = {
  id: 'req-1',
  reference_number: 'KMX-222222',
  rmb_amount: 10,
  total_to_pay: 2000,
  status: 'pending',
  created_at: '2026-11-01T00:00:00.000Z',
  rmb_receive_method: 'wechat',
  bank_name: 'WeChat',
  recipient_name: 'Wei Chen',
  rmb_account_number: 'wei_chen',
  qr_code: 'https://cdn.example/wechat.png',
  receipts: 'https://cdn.example/receipt.png',
  user_email: 'wei@example.com',
  km_id: 'KM1',
};

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn() }),
}));

vi.mock('../lib/telegramAdminClient', () => ({
  telegramAdmin: vi.fn(async () => ({ status: 200, body: { broadcasts: [] } })),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      const state = { key: '' };
      const builder = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        eq(_column: string, value: string) {
          state.key = value;
          return builder;
        },
        single() {
          if (state.key === 'exchange_rate') return Promise.resolve({ data: { value: '210' }, error: null });
          if (state.key === 'platform_status') return Promise.resolve({ data: { value: 'active' }, error: null });
          return Promise.resolve({ data: null, error: { message: 'missing' } });
        },
        then(
          onFulfilled: (value: { data: unknown; error: null }) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) {
          const data = table === 'exchange_requests' ? [wechatRequest] : [];
          return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
        },
      };
      return builder;
    },
  },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function renderDashboard() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>,
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('admin exchange receiving details', () => {
  it('shows the chosen method, the WeChat values, and the QR', async () => {
    await renderDashboard();
    const details = container?.querySelector('[data-testid="rmb-receiving-details"]');
    expect(details?.textContent).toContain('WeChat');
    expect(details?.textContent).toContain('Wei Chen');
    expect(details?.textContent).toContain('wei_chen');
    expect(details?.textContent).toContain('WeChat ID or phone');
    const qr = container?.querySelector('[data-testid="rmb-receiving-qr-link"]') as HTMLAnchorElement;
    expect(qr?.getAttribute('href')).toBe('https://cdn.example/wechat.png');
    expect(qr?.textContent).toBe('WeChat QR code');

    const search = container?.querySelector('input[placeholder="Search by ref, method, or account"]') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(search, 'nobody');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container?.textContent).toContain('No exchange requests found.');

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(search, 'wei_chen');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container?.textContent).toContain('KMX-222222');

    const process = [...(container?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.includes('Process'));
    await act(async () => {
      process?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const panel = container?.querySelectorAll('[data-testid="rmb-receiving-details"]');
    expect(panel?.length).toBeGreaterThan(1);
    expect(container?.querySelector('[data-testid="rmb-receiving-qr"]')?.getAttribute('href')).toBe('https://cdn.example/wechat.png');
    expect(container?.textContent).toContain('View Receipt');
  });
});
