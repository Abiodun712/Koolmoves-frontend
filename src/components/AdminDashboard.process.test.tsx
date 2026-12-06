import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminDashboard from './AdminDashboard';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const requests = [
  {
    id: '1',
    reference_number: 'KMX-100001',
    user_id: 'user-9',
    transaction_key: '11111111-1111-4111-8111-111111111111',
    user_email: 'ada@example.com',
    user_phone: '08031234567',
    km_id: 'KM42',
    rmb_amount: 100,
    naira_amount: 150000,
    status: 'pending',
    receipts: 'user-9/naira/proof.png',
    created_at: '2026-12-01T00:00:00.000Z',
    rmb_receive_method: 'alipay',
    bank_name: 'Alipay',
    recipient_name: 'Ada',
    rmb_account_number: 'ali-1',
  },
  {
    id: '2',
    reference_number: 'KMX-100002',
    user_id: 'user-8',
    user_email: 'ben@example.com',
    user_phone: '08020000000',
    km_id: 'KM8',
    rmb_amount: 40,
    total_naira: 88000,
    status: 'processing',
    receipts: 'https://cdn.example/old-receipt.png',
    created_at: '2026-12-02T00:00:00.000Z',
    rmb_receive_method: 'bank',
    bank_name: 'ICBC',
    recipient_name: 'Ben',
    rmb_account_number: '6222',
  },
];

const assignments = [
  {
    exchange_reference: 'KMX-100001',
    user_id: 'user-9',
    transaction_key: '11111111-1111-4111-8111-111111111111',
    bank_name: 'GTBank',
    account_name: 'KoolMovez Collections',
    account_number: '0123456789',
    previous_admin_bank_ids: [4],
  },
  {
    exchange_reference: 'KMX-100002',
    user_id: 'user-8',
    transaction_key: '22222222-2222-4222-8222-222222222222',
    bank_name: 'Access Bank',
    account_name: 'KoolMovez Ops',
    account_number: '9988776655',
    previous_admin_bank_ids: [],
  },
];

const { updates, uploads } = vi.hoisted(() => ({
  updates: [] as Array<{ reference: string; payload: Record<string, unknown> }>,
  uploads: [] as Array<{ bucket: string; path: string }>,
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn() }),
}));

vi.mock('../lib/telegramAdminClient', () => ({
  telegramAdmin: vi.fn(async () => ({ status: 200, body: { broadcasts: [] } })),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      let pending: Record<string, unknown> | null = null;
      let reference = '';
      let key = '';
      const builder = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        eq(column: string, value: string) {
          if (column === 'reference_number') reference = value;
          if (column === 'key') key = value;
          return builder;
        },
        update(payload: Record<string, unknown>) {
          pending = payload;
          return builder;
        },
        single() {
          if (key === 'exchange_rate') return Promise.resolve({ data: { value: '210' }, error: null });
          if (key === 'platform_status') return Promise.resolve({ data: { value: 'active' }, error: null });
          return Promise.resolve({ data: null, error: { message: 'missing' } });
        },
        then(
          onFulfilled: (value: { data: unknown; error: null }) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) {
          if (table === 'exchange_requests' && pending) {
            const current = requests.find((row) => row.reference_number === reference) ?? { reference_number: reference };
            const saved = { ...current, ...pending };
            updates.push({ reference, payload: pending });
            pending = null;
            return Promise.resolve({ data: [saved], error: null }).then(onFulfilled, onRejected);
          }
          const data = table === 'exchange_requests'
            ? requests
            : table === 'exchange_naira_assignments'
              ? assignments
              : [];
          return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
        },
      };
      return builder;
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string) => {
          uploads.push({ bucket, path });
          return { error: null };
        },
        createSignedUrl: async (path: string, expiresIn: number) => ({
          data: { signedUrl: `https://signed.example/${expiresIn}/${path}` },
          error: null,
        }),
      }),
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
  updates.length = 0;
  uploads.length = 0;
});

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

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
  await flush();
}

function buttonNamed(scope: ParentNode | null | undefined, label: string) {
  return [...(scope?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.trim() === label);
}

async function click(scope: ParentNode | null | undefined, label: string) {
  await act(async () => {
    buttonNamed(scope, label)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
}

describe('admin process and profile', () => {
  it('shows the live request, the assigned account, and refreshes reject or complete details', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    await renderDashboard();
    expect(container?.textContent).toContain('KMX-100001');
    expect(container?.textContent).toContain('₦150,000');
    expect(container?.textContent).toContain('₦88,000');

    await click(container, 'View Profile');
    const profile = container?.querySelector('[data-testid="profile-modal"]');
    expect(profile?.textContent).toContain('ada@example.com');
    expect(profile?.textContent).toContain('08031234567');
    expect(profile?.textContent).toContain('KM42');
    expect(profile?.textContent).toContain('GTBank');
    expect(profile?.textContent).toContain('0123456789');
    expect(profile?.querySelector('[data-testid="assigned-naira-replaced"]')?.textContent).toContain('Yes');
    await click(profile, 'Close Profile');

    await click(container, 'Process');
    const modal = () => container?.querySelector('[data-testid="process-modal"]');
    expect(modal()?.querySelector('[data-testid="request-reference"]')?.textContent).toContain('KMX-100001');
    expect(modal()?.querySelector('[data-testid="request-reference"]')?.textContent).not.toContain('Not Provided');
    expect(modal()?.querySelector('[data-testid="request-naira-amount"]')?.textContent).toContain('₦150,000');
    expect(modal()?.querySelector('[data-testid="request-user-email"]')?.textContent).toContain('ada@example.com');
    expect(modal()?.querySelector('[data-testid="request-user-phone"]')?.textContent).toContain('08031234567');
    expect(modal()?.querySelector('[data-testid="request-km-id"]')?.textContent).toContain('KM42');
    expect(modal()?.textContent).toContain('KoolMovez Collections');
    expect(modal()?.querySelector('[data-testid="assigned-naira-replaced"]')?.textContent).toContain('Yes');
    expect(modal()?.querySelector('[data-testid="process-naira-proof"]')?.getAttribute('href')).toBe(
      'https://signed.example/3600/user-9/naira/proof.png',
    );

    await click(modal(), 'Mark as Processing');
    expect(updates[0]).toMatchObject({ reference: 'KMX-100001', payload: { status: 'processing' } });

    const input = modal()?.querySelector('[data-testid="rmb-proof-upload"]') as HTMLInputElement;
    const file = new File(['png'], 'rmb-paid.png', { type: 'image/png' });
    await act(async () => {
      Object.defineProperty(input, 'files', { configurable: true, value: { 0: file, length: 1, item: () => file } });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    expect(uploads).toHaveLength(1);
    expect(uploads[0]?.bucket).toBe('exchange-payment-receipts');
    expect(uploads[0]?.path).toMatch(/^user-9\/rmb\/.+\.png$/);
    expect(updates[1]?.reference).toBe('KMX-100001');
    expect(updates[1]?.payload.status).toBe('completed');
    expect(updates[1]?.payload.rmb_payment_proof).toBe(uploads[0]?.path);
    expect(modal()?.querySelector('[data-testid="process-completed-at"]')?.textContent).toContain('2026');
    expect(modal()?.querySelector('[data-testid="process-rmb-proof"]')?.getAttribute('href')).toBe(
      `https://signed.example/3600/${uploads[0]?.path}`,
    );

    await click(modal(), 'Close');
    const processButtons = [...(container?.querySelectorAll('button') ?? [])].filter((button) => button.textContent?.trim() === 'Process');
    await act(async () => {
      processButtons[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();
    expect(modal()?.querySelector('[data-testid="request-reference"]')?.textContent).toContain('KMX-100002');
    expect(modal()?.querySelector('[data-testid="request-naira-amount"]')?.textContent).toContain('₦88,000');
    expect(modal()?.querySelector('[data-testid="assigned-naira-replaced"]')?.textContent).toContain('No');
    expect(modal()?.querySelector('[data-testid="process-naira-proof"]')?.getAttribute('href')).toBe(
      'https://cdn.example/old-receipt.png',
    );

    await click(modal(), 'Reject');
    const reason = container?.querySelector('textarea') as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(reason, 'Paid the wrong account');
      reason.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(container?.querySelector('[data-testid="reject-modal"]'), 'Confirm Reject');
    expect(updates.at(-1)).toMatchObject({
      reference: 'KMX-100002',
      payload: { status: 'rejected', admin_note: 'Paid the wrong account' },
    });
    expect(modal()?.querySelector('[data-testid="process-admin-note"]')?.textContent).toContain('Paid the wrong account');
    expect(modal()?.textContent).toContain('Rejected');
  });
});
