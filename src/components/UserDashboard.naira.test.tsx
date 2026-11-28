import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCOUNT_NUMBER_MISSING,
  BANK_NAME_MISSING,
  PAYMENT_PROOF_MISSING,
  RECIPIENT_NAME_MISSING,
} from '../lib/exchangeSubmitRequirements';
import UserDashboard from './UserDashboard';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { calls, inserts, rpc } = vi.hoisted(() => ({
  calls: [] as string[],
  inserts: [] as unknown[],
  rpc: vi.fn(async (name: string, args: Record<string, string>) => {
    calls.push(`rpc:${name}:${args.p_transaction_key ?? ''}:${args.p_reference ?? ''}`);
    if (name === 'request_exchange_naira_account') {
      return {
        data: [
          { bank_name: 'Shown Bank', account_name: 'KoolMovez Collections', account_number: '1111222233' },
          { bank_name: 'Hidden Bank', account_name: 'Other Collections', account_number: '9999888877' },
        ],
        error: null,
      };
    }
    return { data: null, error: null };
  }),
}));

vi.mock('../lib/supabaseClient', () => {
  const builder = (table: string) => {
    calls.push(`from:${table}`);
    const query: Record<string, unknown> = {};
    query.select = (columns: string) => {
      calls.push(`select:${table}:${columns}`);
      return query;
    };
    query.eq = (column: string, value: string) => {
      calls.push(`eq:${table}:${column}=${value}`);
      return query;
    };
    query.in = () => query;
    query.order = () => query;
    query.insert = (payload: unknown) => {
      inserts.push(payload);
      return Promise.resolve({ error: null });
    };
    query.single = () => Promise.resolve({
      data: { km_id: 'KM9', email: 'ada@example.com', phone: '0801' },
      error: null,
    });
    query.then = (
      resolve: (value: { data: unknown[]; error: null }) => unknown,
      reject?: (reason: unknown) => unknown,
    ) => {
      const data = table === 'exchange_requests'
        ? inserts.map((payload) => {
            const row = (Array.isArray(payload) ? payload[0] : payload) as Record<string, unknown>;
            return { ...row, id: 'saved-1', created_at: new Date().toISOString(), status: 'pending' };
          })
        : [];
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    };
    return query;
  };
  return {
    supabase: {
      auth: {
        getUser: async () => ({ data: { user: { id: 'user-1' } } }),
      },
      from: (table: string) => builder(table),
      rpc,
      storage: {
        from: () => ({
          upload: async () => ({ error: null }),
          getPublicUrl: () => ({ data: { publicUrl: 'https://cdn.example/receipt.png' } }),
        }),
      },
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function typeInto(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function setAmount(rootEl: HTMLElement, value = '100') {
  await typeInto(rootEl.querySelector('input[placeholder="e.g. 1000"]') as HTMLInputElement, value);
}

async function fillReceiving(
  rootEl: HTMLElement,
  fields: { bank?: string; recipient?: string; account?: string } = {},
) {
  if (fields.bank !== '') {
    await typeInto(rootEl.querySelector('#exchange-bank-name') as HTMLInputElement, fields.bank ?? 'Alipay');
  }
  if (fields.recipient !== '') {
    await typeInto(rootEl.querySelector('#exchange-recipient-name') as HTMLInputElement, fields.recipient ?? 'Ada Chen');
  }
  if (fields.account !== '') {
    await typeInto(rootEl.querySelector('#exchange-rmb-account') as HTMLInputElement, fields.account ?? 'ALI123456');
  }
}

async function chooseFile(input: HTMLInputElement, file: File) {
  await act(async () => {
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: { 0: file, length: 1, item: () => file },
    });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await flush();
}

async function submitForm(rootEl: HTMLElement) {
  const form = rootEl.querySelector('form') as HTMLFormElement;
  await act(async () => {
    form.requestSubmit();
  });
  await flush();
  await flush();
}

async function renderDashboard() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<UserDashboard />);
  });
  await flush();
}

beforeEach(() => {
  calls.length = 0;
  inserts.length = 0;
  rpc.mockClear();
  sessionStorage.clear();
  vi.stubGlobal('alert', vi.fn());
});

afterEach(async () => {
  if (root) {
    const mounted = root;
    await act(async () => mounted.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  vi.unstubAllGlobals();
});

describe('customer exchange Naira account', () => {
  it('keeps the receipt upload and hides every account until the button is clicked', async () => {
    await renderDashboard();
    expect(container?.textContent).toContain('Exchange');
    expect(container?.textContent).toContain('New Exchange');
    expect(container?.textContent).not.toContain('Home / New Exchange');
    expect(container?.textContent).not.toContain('Dashboard');
    expect(container?.textContent).toContain('Upload Proof of Payment');
    expect(container?.textContent).toContain('Request Naira account');
    expect(container?.querySelector('[data-testid="naira-account-number"]')).toBeNull();
    expect(container?.textContent).not.toContain('1111222233');
    expect(container?.textContent).not.toContain('9999888877');
    expect(container?.textContent).not.toContain('0123456789');
    expect(calls.some((call) => call.startsWith('rpc:request_exchange_naira_account'))).toBe(false);
    expect(calls).not.toContain('from:admin_banks');
    expect(container?.querySelector('input[type="file"][accept="image/*"]')).not.toBeNull();
  });

  it('reveals one account, keeps the receipt step, and saves that receipt on submit', async () => {
    await renderDashboard();
    const button = container?.querySelector('[data-testid="request-naira-account"]') as HTMLButtonElement;
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();

    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).not.toContain('9999888877');
    expect(container?.textContent).toContain('Upload Proof of Payment');

    const fileInput = container?.querySelectorAll('input[type="file"]')[0] as HTMLInputElement;
    const file = new File(['png'], 'naira-receipt.png', { type: 'image/png' });
    await act(async () => {
      Object.defineProperty(fileInput, 'files', {
        configurable: true,
        value: { 0: file, length: 1, item: () => file },
      });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();
    expect(container?.textContent).toContain('Receipt image uploaded successfully');

    await setAmount(container as HTMLElement);
    await fillReceiving(container as HTMLElement);
    expect(container?.textContent).toContain('KM9');
    await submitForm(container as HTMLElement);

    const payload = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(payload.receipts).toBe('https://cdn.example/receipt.png');
    expect(payload.bank_name).toBe('Alipay');
    expect(payload.recipient_name).toBe('Ada Chen');
    expect(payload.rmb_account_number).toBe('ALI123456');
    expect(payload.user_id).toBe('user-1');
    expect(String(payload.reference_number)).toMatch(/^KMX-\d{6}$/);
    expect(calls.some((call) => call.startsWith('rpc:attach_exchange_naira_account:'))).toBe(true);
    expect(calls.some((call) => call.includes(String(payload.reference_number)))).toBe(true);
    expect(container?.textContent).toContain('View Receipt');
  });

  it('shows the same account again after a refresh of that transaction', async () => {
    const transactionKey = '33333333-3333-4333-8333-333333333333';
    sessionStorage.setItem(
      'koolmovez.exchange.nairaTransaction',
      JSON.stringify({ transactionKey, revealed: true }),
    );
    await renderDashboard();
    await flush();
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).not.toContain('9999888877');
    expect(calls.some((call) => call.startsWith(`rpc:request_exchange_naira_account:${transactionKey}:`))).toBe(true);
  });
});

describe('exchange submit requires proof and RMB receiving details', () => {
  it('blocks submit when the receipt is missing and points to the upload', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    await fillReceiving(container as HTMLElement);
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain('This exchange was not submitted.');
    expect(container?.textContent).toContain(PAYMENT_PROOF_MISSING);
    expect(container?.textContent).toContain('Submit Exchange Request');
    expect(container?.textContent).not.toContain('View Receipt');
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    expect(proof.getAttribute('aria-invalid')).toBe('true');
    expect(proof.parentElement?.textContent).toContain(PAYMENT_PROOF_MISSING);
    expect(document.activeElement).toBe(proof);
    expect(window.alert).not.toHaveBeenCalled();
  });

  it('does not treat an empty receipt file as proof of payment', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    await fillReceiving(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File([], 'empty.png', { type: 'image/png' }));

    expect(container?.textContent).toContain(PAYMENT_PROOF_MISSING);
    expect(container?.textContent).not.toContain('Receipt image uploaded successfully');
    await submitForm(container as HTMLElement);
    expect(inserts).toHaveLength(0);
    expect(document.activeElement).toBe(proof);
  });

  it('blocks submit when RMB receiving details are missing and points to those fields', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    const qr = container?.querySelectorAll('input[type="file"]')[1] as HTMLInputElement;
    await chooseFile(qr, new File(['png'], 'wallet-qr.png', { type: 'image/png' }));
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain('QR Code image uploaded successfully');
    expect(container?.textContent).toContain(BANK_NAME_MISSING);
    expect(container?.textContent).toContain(RECIPIENT_NAME_MISSING);
    expect(container?.textContent).toContain(ACCOUNT_NUMBER_MISSING);
    expect(container?.querySelector('#exchange-bank-name')?.getAttribute('aria-invalid')).toBe('true');
    expect(container?.querySelector('#exchange-bank-name')?.parentElement?.textContent).toContain(BANK_NAME_MISSING);
    expect(document.activeElement).toBe(container?.querySelector('#exchange-bank-name'));
    expect(container?.textContent).not.toContain('View Receipt');
  });

  it('blocks submit when RMB receiving details are incomplete', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { bank: '', recipient: 'Ada Chen', account: '   ' });
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain(BANK_NAME_MISSING);
    expect(container?.textContent).toContain(ACCOUNT_NUMBER_MISSING);
    expect(container?.querySelector('#exchange-recipient-name')?.getAttribute('aria-invalid')).toBe('false');
    expect(container?.querySelector('#exchange-rmb-account')?.getAttribute('aria-invalid')).toBe('true');
    expect(container?.querySelector('#exchange-rmb-account')?.parentElement?.textContent).toContain(ACCOUNT_NUMBER_MISSING);
    expect(document.activeElement).toBe(container?.querySelector('#exchange-bank-name'));
  });

  it('submits when the receipt and RMB receiving details are both present', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { bank: 'ICBC', recipient: 'Li Wei', account: '622200123456' });
    expect(container?.querySelector('[data-testid="naira-account-number"]')).toBeNull();
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(1);
    const payload = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(payload.receipts).toBe('https://cdn.example/receipt.png');
    expect(payload.bank_name).toBe('ICBC');
    expect(payload.recipient_name).toBe('Li Wei');
    expect(payload.rmb_account_number).toBe('622200123456');
    expect(calls.some((call) => call.startsWith('rpc:request_exchange_naira_account'))).toBe(false);
    expect(container?.textContent).toContain('View Receipt');
    expect(container?.textContent).not.toContain('This exchange was not submitted.');
  });
});
