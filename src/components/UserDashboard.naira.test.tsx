import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALIPAY_ACCOUNT_MISSING,
  ALIPAY_RECIPIENT_MISSING,
  BANK_ACCOUNT_NUMBER_MISSING,
  BANK_NAME_MISSING,
  NAIRA_ACCOUNT_MISSING,
  PAYMENT_PROOF_MISSING,
  RMB_METHOD_MISSING,
  WECHAT_ID_MISSING,
  WECHAT_QR_MISSING,
} from '../lib/exchangeSubmitRequirements';
import UserDashboard from './UserDashboard';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { calls, inserts, rpc, poolState } = vi.hoisted(() => {
  const calls: string[] = [];
  const inserts: unknown[] = [];
  const poolState = {
    assignedIndex: 0,
    onlyOne: false,
    failNairaUpload: false,
    accounts: [
      { bank_name: 'Shown Bank', account_name: 'KoolMovez Collections', account_number: '1111222233' },
      { bank_name: 'Other Bank', account_name: 'Other Collections', account_number: '2222333344' },
    ],
  };
  const decoy = { bank_name: 'Hidden Bank', account_name: 'Hidden Collections', account_number: '9999888877' };
  const rpc = vi.fn(async (name: string, args: Record<string, string>) => {
    calls.push(`rpc:${name}:${args.p_transaction_key ?? ''}:${args.p_reference ?? ''}`);
    if (name === 'request_exchange_naira_account') {
      const current = poolState.accounts[poolState.assignedIndex] ?? poolState.accounts[0];
      return { data: [current, decoy], error: null };
    }
    if (name === 'replace_exchange_naira_account') {
      if (poolState.onlyOne) {
        return { data: null, error: { message: 'no_other_naira_account' } };
      }
      const nextIndex = poolState.assignedIndex === 0 ? 1 : 0;
      poolState.assignedIndex = nextIndex;
      return { data: [poolState.accounts[nextIndex]], error: null };
    }
    return { data: null, error: null };
  });
  return { calls, inserts, rpc, poolState };
});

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
        from: (bucket: string) => ({
          upload: async (path: string) => {
            calls.push(`upload:${bucket}:${path}`);
            if (poolState.failNairaUpload && bucket === 'exchange-payment-receipts') {
              return { error: { message: 'bucket missing' } };
            }
            return { error: null };
          },
          getPublicUrl: () => ({ data: { publicUrl: 'https://cdn.example/receipt.png' } }),
          createSignedUrl: async (path: string, expiresIn: number) => {
            calls.push(`sign:${bucket}:${expiresIn}:${path}`);
            return { data: { signedUrl: `https://signed.example/${expiresIn}/${path}` }, error: null };
          },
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

async function chooseMethod(rootEl: HTMLElement, method: 'bank' | 'alipay' | 'wechat') {
  const radio = rootEl.querySelector(`#exchange-rmb-method-${method}`) as HTMLInputElement;
  await act(async () => {
    radio.click();
  });
  await flush();
}

async function fillReceiving(
  rootEl: HTMLElement,
  fields: {
    method?: 'bank' | 'alipay' | 'wechat';
    bank?: string;
    accountName?: string;
    accountNumber?: string;
    recipient?: string;
    account?: string;
    wechatId?: string;
  } = {},
) {
  const method = fields.method ?? 'alipay';
  await chooseMethod(rootEl, method);
  if (method === 'bank') {
    if (fields.bank !== '') {
      await typeInto(rootEl.querySelector('#exchange-bank-name') as HTMLInputElement, fields.bank ?? 'ICBC');
    }
    if (fields.accountName !== '') {
      await typeInto(rootEl.querySelector('#exchange-bank-account-name') as HTMLInputElement, fields.accountName ?? 'Li Wei');
    }
    if (fields.accountNumber !== '') {
      await typeInto(rootEl.querySelector('#exchange-bank-account-number') as HTMLInputElement, fields.accountNumber ?? '622200123456');
    }
    return;
  }
  if (method === 'wechat') {
    if (fields.recipient !== '') {
      await typeInto(rootEl.querySelector('#exchange-wechat-recipient') as HTMLInputElement, fields.recipient ?? 'Wei Chen');
    }
    if (fields.wechatId !== '') {
      await typeInto(rootEl.querySelector('#exchange-wechat-id') as HTMLInputElement, fields.wechatId ?? 'wei_chen');
    }
    return;
  }
  if (fields.recipient !== '') {
    await typeInto(rootEl.querySelector('#exchange-alipay-recipient') as HTMLInputElement, fields.recipient ?? 'Ada Chen');
  }
  if (fields.account !== '') {
    await typeInto(rootEl.querySelector('#exchange-alipay-account') as HTMLInputElement, fields.account ?? 'ALI123456');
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

function transactionKeyFrom(prefix: string) {
  const call = calls.find((entry) => entry.startsWith(prefix));
  return call?.split(':')[2] ?? '';
}

async function clickTestId(id: string) {
  const button = container?.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement;
  await act(async () => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
}

async function revealAccount() {
  await clickTestId('request-naira-account');
}

beforeEach(() => {
  calls.length = 0;
  inserts.length = 0;
  rpc.mockClear();
  poolState.assignedIndex = 0;
  poolState.onlyOne = false;
  poolState.failNairaUpload = false;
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
    expect(container?.querySelector('[data-testid="request-another-naira-account"]')).toBeNull();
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
    expect(payload.receipts).toMatch(/^user-1\/naira\/.+\.png$/);
    expect(String(payload.receipts)).not.toMatch(/^https?:/);
    expect(calls.some((call) => call.startsWith('upload:exchange-payment-receipts:'))).toBe(true);
    expect(calls.some((call) => call.startsWith('upload:receipts:'))).toBe(false);
    expect(payload.rmb_receive_method).toBe('alipay');
    expect(payload.bank_name).toBe('Alipay');
    expect(payload.recipient_name).toBe('Ada Chen');
    expect(payload.rmb_account_number).toBe('ALI123456');
    expect(payload.qr_code).toBeUndefined();
    expect(payload.transaction_key).toBe(transactionKeyFrom('rpc:request_exchange_naira_account:'));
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
    expect(calls.some((call) => call.startsWith('rpc:replace_exchange_naira_account'))).toBe(false);
  });

  it('does not switch to another account until the customer confirms', async () => {
    await renderDashboard();
    await revealAccount();
    const transactionKey = transactionKeyFrom('rpc:request_exchange_naira_account:');
    await clickTestId('request-another-naira-account');

    expect(container?.textContent).toContain('already paid the account on screen');
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(calls.some((call) => call.startsWith('rpc:replace_exchange_naira_account'))).toBe(false);

    await clickTestId('cancel-another-naira-account');
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).not.toContain('2222333344');
    expect(calls.some((call) => call.startsWith('rpc:replace_exchange_naira_account'))).toBe(false);
    expect(transactionKeyFrom('rpc:request_exchange_naira_account:')).toBe(transactionKey);
  });

  it('stores a different account for the same transaction and keeps it after refresh', async () => {
    await renderDashboard();
    await revealAccount();
    const transactionKey = transactionKeyFrom('rpc:request_exchange_naira_account:');
    await clickTestId('request-another-naira-account');
    await clickTestId('confirm-another-naira-account');

    expect(transactionKeyFrom('rpc:replace_exchange_naira_account:')).toBe(transactionKey);
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('2222333344');
    expect(container?.textContent).toContain('Other Bank');
    expect(container?.textContent).not.toContain('1111222233');
    expect(container?.textContent).not.toContain('9999888877');
    expect(container?.querySelector('[data-testid="naira-payment-guidance"]')?.textContent).toContain('2222333344');
    expect(container?.querySelector('[data-testid="naira-payment-guidance"]')?.textContent).toContain('Upload the payment receipt for that account');
    const stored = JSON.parse(sessionStorage.getItem('koolmovez.exchange.nairaTransaction') ?? '{}') as {
      transactionKey?: string;
      revealed?: boolean;
    };
    expect(stored).toEqual({ transactionKey, revealed: true });

    if (root) {
      const mounted = root;
      await act(async () => mounted.unmount());
    }
    container?.remove();
    root = null;
    calls.length = 0;
    await renderDashboard();
    await flush();

    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('2222333344');
    expect(container?.textContent).not.toContain('1111222233');
    expect(container?.querySelector('[data-testid="naira-payment-guidance"]')?.textContent).toContain('2222333344');
    expect(calls.some((call) => call.startsWith(`rpc:request_exchange_naira_account:${transactionKey}:`))).toBe(true);
    expect(calls.some((call) => call.startsWith('rpc:replace_exchange_naira_account'))).toBe(false);
  });

  it('keeps the current account and asks the customer to contact support when no other account is available', async () => {
    poolState.onlyOne = true;
    await renderDashboard();
    await revealAccount();
    await clickTestId('request-another-naira-account');
    await clickTestId('confirm-another-naira-account');

    expect(calls.some((call) => call.startsWith('rpc:replace_exchange_naira_account'))).toBe(true);
    expect(poolState.assignedIndex).toBe(0);
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).not.toContain('2222333344');
    expect(container?.textContent).toContain('No other company Naira account is available');
    expect(container?.textContent).toContain('Contact support');
    expect(container?.textContent).toContain('This account is unchanged');
    expect(container?.querySelector('[data-testid="naira-payment-guidance"]')?.textContent).toContain('1111222233');
  });

  it('starts a new transaction after a successful submit', async () => {
    await renderDashboard();
    await revealAccount();
    const firstKey = transactionKeyFrom('rpc:request_exchange_naira_account:');
    expect(JSON.parse(sessionStorage.getItem('koolmovez.exchange.nairaTransaction') ?? '{}')).toEqual({
      transactionKey: firstKey,
      revealed: true,
    });

    const fileInput = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(fileInput, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await setAmount(container as HTMLElement);
    await fillReceiving(container as HTMLElement);
    await submitForm(container as HTMLElement);

    const submitted = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(submitted.transaction_key).toBe(firstKey);

    const stored = JSON.parse(sessionStorage.getItem('koolmovez.exchange.nairaTransaction') ?? '{}') as {
      transactionKey: string;
      revealed: boolean;
    };
    expect(stored.revealed).toBe(false);
    expect(stored.transactionKey).not.toBe(firstKey);
    expect(stored.transactionKey).toMatch(/^[0-9a-fA-F-]{36}$/);

    const newExchange = [...(container?.querySelectorAll('button') ?? [])].find((button) =>
      button.textContent?.includes('New Exchange'),
    ) as HTMLButtonElement;
    await act(async () => {
      newExchange.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();

    expect(container?.querySelector('[data-testid="naira-account-number"]')).toBeNull();
    expect(container?.querySelector('[data-testid="request-another-naira-account"]')).toBeNull();
    expect(container?.textContent).toContain('Request Naira account');
    await clickTestId('request-naira-account');
    const requestCalls = calls.filter((call) => call.startsWith('rpc:request_exchange_naira_account:'));
    expect(requestCalls.at(-1)?.split(':')[2]).toBe(stored.transactionKey);
    expect(requestCalls.filter((call) => call.startsWith(`rpc:request_exchange_naira_account:${firstKey}:`))).toHaveLength(1);
  });
});

describe('exchange submit requires a shown Naira account, proof, and RMB receiving details', () => {
  it('blocks submit when the Naira account has not been requested and points to that control', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { method: 'bank', bank: 'ICBC', accountName: 'Li Wei', accountNumber: '622200123456' });
    expect(container?.querySelector('[data-testid="naira-account-number"]')).toBeNull();
    expect(container?.textContent).toContain('Required before you submit');
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain('This exchange was not submitted.');
    expect(container?.textContent).toContain(NAIRA_ACCOUNT_MISSING);
    expect(container?.querySelector('[data-testid="naira-account-error"]')?.textContent).toBe(NAIRA_ACCOUNT_MISSING);
    const request = container?.querySelector('#request-naira-account') as HTMLButtonElement;
    expect(request.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(request);
    expect(window.alert).not.toHaveBeenCalled();
    expect(container?.textContent).not.toContain('View Receipt');
    expect(calls.some((call) => call.startsWith('rpc:request_exchange_naira_account'))).toBe(false);
  });

  it('points at the Naira account request when that account and the receipt are both missing', async () => {
    await renderDashboard();
    await setAmount(container as HTMLElement);
    await fillReceiving(container as HTMLElement);
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain(NAIRA_ACCOUNT_MISSING);
    expect(container?.textContent).toContain(PAYMENT_PROOF_MISSING);
    expect(document.activeElement).toBe(container?.querySelector('#request-naira-account'));
    expect(container?.textContent).not.toContain('View Receipt');
  });

  it('blocks submit when the receipt is missing and points to the upload', async () => {
    await renderDashboard();
    await revealAccount();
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
    await revealAccount();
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

  it('hides method fields until the customer chooses how to receive RMB', async () => {
    await renderDashboard();
    expect(container?.querySelector('#exchange-rmb-method-bank')).not.toBeNull();
    expect(container?.querySelector('#exchange-rmb-method-alipay')).not.toBeNull();
    expect(container?.querySelector('#exchange-rmb-method-wechat')).not.toBeNull();
    expect(container?.querySelector('[data-testid="exchange-rmb-bank-fields"]')).toBeNull();
    expect(container?.querySelector('[data-testid="exchange-rmb-alipay-fields"]')).toBeNull();
    expect(container?.querySelector('[data-testid="exchange-rmb-wechat-fields"]')).toBeNull();
    expect(container?.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });

  it('shows only the fields for the chosen method', async () => {
    await renderDashboard();
    await chooseMethod(container as HTMLElement, 'bank');
    expect(container?.querySelector('#exchange-bank-name')).not.toBeNull();
    expect(container?.querySelector('#exchange-bank-account-name')).not.toBeNull();
    expect(container?.querySelector('#exchange-bank-account-number')).not.toBeNull();
    expect(container?.querySelector('#exchange-alipay-account')).toBeNull();
    expect(container?.querySelector('#exchange-wechat-qr')).toBeNull();
    expect(container?.querySelectorAll('input[type="file"]')).toHaveLength(1);

    await chooseMethod(container as HTMLElement, 'alipay');
    expect(container?.querySelector('#exchange-bank-name')).toBeNull();
    expect(container?.textContent).toContain('This can be a phone number, an email, or an Alipay ID.');
    expect(container?.textContent).toContain('A QR code does not replace the Alipay account.');
    expect(container?.querySelector('#exchange-alipay-qr')).not.toBeNull();

    await chooseMethod(container as HTMLElement, 'wechat');
    expect(container?.querySelector('#exchange-alipay-account')).toBeNull();
    expect(container?.querySelector('#exchange-wechat-id')).not.toBeNull();
    expect(container?.querySelector('#exchange-wechat-qr')).not.toBeNull();
    expect(container?.querySelector('[data-testid="exchange-rmb-wechat-fields"]')?.textContent).toContain('Required');
  });

  it('blocks submit when no receiving method is chosen and focuses the first choice', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain('This exchange was not submitted.');
    expect(container?.textContent).toContain(RMB_METHOD_MISSING);
    expect(container?.querySelector('#exchange-rmb-method-bank')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(container?.querySelector('#exchange-rmb-method-bank'));
    expect(container?.textContent).not.toContain('View Receipt');
  });

  it('blocks a bank submit that is missing required fields and does not offer a QR upload', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { method: 'bank', bank: '', accountName: 'Li Wei', accountNumber: '' });
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain(BANK_NAME_MISSING);
    expect(container?.textContent).toContain(BANK_ACCOUNT_NUMBER_MISSING);
    expect(container?.querySelector('#exchange-bank-account-name')?.getAttribute('aria-invalid')).toBe('false');
    expect(container?.querySelector('#exchange-bank-account-number')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(container?.querySelector('#exchange-bank-name'));
    expect(container?.querySelector('input[type="file"]#exchange-wechat-qr')).toBeNull();
  });

  it('does not let an Alipay QR replace the Alipay account', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await chooseMethod(container as HTMLElement, 'alipay');
    const qr = container?.querySelector('#exchange-alipay-qr') as HTMLInputElement;
    await chooseFile(qr, new File(['png'], 'alipay-qr.png', { type: 'image/png' }));
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain('QR Code image uploaded successfully');
    expect(container?.textContent).toContain(ALIPAY_RECIPIENT_MISSING);
    expect(container?.textContent).toContain(ALIPAY_ACCOUNT_MISSING);
    expect(document.activeElement).toBe(container?.querySelector('#exchange-alipay-recipient'));
  });

  it('blocks a WeChat submit that has no QR code and focuses that upload', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { method: 'wechat', recipient: 'Wei Chen', wechatId: 'wei_chen' });
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(0);
    expect(container?.textContent).toContain(WECHAT_QR_MISSING);
    expect(container?.textContent).not.toContain(WECHAT_ID_MISSING);
    expect(container?.querySelector('#exchange-wechat-qr')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(container?.querySelector('#exchange-wechat-qr'));
  });

  it('drops values from the previous method when the customer switches', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, {
      method: 'bank',
      bank: 'ICBC',
      accountName: 'Li Wei',
      accountNumber: '622200123456',
    });
    await fillReceiving(container as HTMLElement, {
      method: 'wechat',
      recipient: 'Wei Chen',
      wechatId: 'wei_chen',
    });
    const qr = container?.querySelector('#exchange-wechat-qr') as HTMLInputElement;
    await chooseFile(qr, new File(['png'], 'wechat-qr.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, {
      method: 'alipay',
      recipient: 'Ada Chen',
      account: 'ada@example.com',
    });
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(1);
    const payload = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(payload.rmb_receive_method).toBe('alipay');
    expect(payload.bank_name).toBe('Alipay');
    expect(payload.recipient_name).toBe('Ada Chen');
    expect(payload.rmb_account_number).toBe('ada@example.com');
    expect(payload.qr_code).toBeUndefined();
    expect(payload).not.toHaveProperty('wechat_id');
    expect(JSON.stringify(payload)).not.toContain('ICBC');
    expect(JSON.stringify(payload)).not.toContain('622200123456');
    expect(JSON.stringify(payload)).not.toContain('wei_chen');
  });

  it('submits a WeChat request with the recipient, ID, and QR code', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, { method: 'wechat', recipient: 'Wei Chen', wechatId: '+86 138 0000' });
    const qr = container?.querySelector('#exchange-wechat-qr') as HTMLInputElement;
    await chooseFile(qr, new File(['png'], 'wechat-qr.png', { type: 'image/png' }));
    await submitForm(container as HTMLElement);

    const payload = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(payload.rmb_receive_method).toBe('wechat');
    expect(payload.bank_name).toBe('WeChat');
    expect(payload.recipient_name).toBe('Wei Chen');
    expect(payload.rmb_account_number).toBe('+86 138 0000');
    expect(payload.qr_code).toBe('https://cdn.example/receipt.png');
    expect(payload.transaction_key).toBe(transactionKeyFrom('rpc:request_exchange_naira_account:'));
    expect(JSON.stringify(payload)).not.toContain('ICBC');
  });

  it('submits when a revealed Naira account, the receipt, and the RMB receiving details are present', async () => {
    await renderDashboard();
    await revealAccount();
    await setAmount(container as HTMLElement);
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    await fillReceiving(container as HTMLElement, {
      method: 'bank',
      bank: 'ICBC',
      accountName: 'Li Wei',
      accountNumber: '622200123456',
    });
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    await submitForm(container as HTMLElement);

    expect(inserts).toHaveLength(1);
    const payload = (inserts[0] as Array<Record<string, unknown>>)[0];
    expect(payload.receipts).toMatch(/^user-1\/naira\/.+\.png$/);
    expect(String(payload.receipts)).not.toMatch(/^https?:/);
    expect(calls.some((call) => call.startsWith('upload:exchange-payment-receipts:'))).toBe(true);
    expect(calls.some((call) => call.startsWith('upload:receipts:'))).toBe(false);
    expect(payload.rmb_receive_method).toBe('bank');
    expect(payload.bank_name).toBe('ICBC');
    expect(payload.recipient_name).toBe('Li Wei');
    expect(payload.rmb_account_number).toBe('622200123456');
    expect(payload.qr_code).toBeUndefined();
    expect(payload.transaction_key).toBe(transactionKeyFrom('rpc:request_exchange_naira_account:'));
    expect(container?.textContent).toContain('View Receipt');
    const receiptLink = container?.querySelector('[data-testid="customer-naira-receipt"]');
    expect(receiptLink?.getAttribute('href')).toBe(`https://signed.example/3600/${String(payload.receipts)}`);
    expect(container?.textContent).not.toContain('This exchange was not submitted.');
  });

  it('does not store a receipt URL when the private upload fails', async () => {
    poolState.failNairaUpload = true;
    await renderDashboard();
    await revealAccount();
    const proof = container?.querySelector('#exchange-payment-proof') as HTMLInputElement;
    await chooseFile(proof, new File(['png'], 'naira-receipt.png', { type: 'image/png' }));
    expect(container?.textContent).not.toContain('Receipt image uploaded successfully');
    expect(calls.some((call) => call.startsWith('upload:exchange-payment-receipts:'))).toBe(true);
    expect(calls.some((call) => call.startsWith('upload:receipts:'))).toBe(false);
    expect(calls.some((call) => call.startsWith('upload:payment-receipts:'))).toBe(false);
  });
});
