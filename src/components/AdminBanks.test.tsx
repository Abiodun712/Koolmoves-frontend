import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminBanks from './AdminBanks';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { rows, writes, tables } = vi.hoisted(() => ({
  rows: [
    {
      id: 1,
      bank_name: 'GTBank',
      account_name: 'KoolMovez Collections',
      account_number: '0123456789',
      status: 'active',
    },
  ] as Array<Record<string, unknown>>,
  writes: [] as Array<Record<string, unknown>>,
  tables: [] as string[],
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      tables.push(table);
      let pending: Record<string, unknown> | null = null;
      let rowId = '';
      const builder = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        eq(_column: string, value: string | number) {
          rowId = String(value);
          return builder;
        },
        update(payload: Record<string, unknown>) {
          pending = payload;
          return builder;
        },
        insert(payload: Record<string, unknown>) {
          pending = payload;
          rows.push({ id: rows.length + 1, ...payload });
          writes.push({ table, op: 'insert', payload });
          return builder;
        },
        then(
          onFulfilled: (value: { data: unknown; error: null }) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) {
          if (pending && rowId) {
            const row = rows.find((item) => String(item.id) === rowId);
            if (row) Object.assign(row, pending);
            writes.push({ table, op: 'update', id: rowId, payload: pending });
          }
          pending = null;
          return Promise.resolve({ data: rows.map((row) => ({ ...row })), error: null }).then(onFulfilled, onRejected);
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
  rows.splice(0, rows.length, {
    id: 1,
    bank_name: 'GTBank',
    account_name: 'KoolMovez Collections',
    account_number: '0123456789',
    status: 'active',
  });
  writes.length = 0;
  tables.length = 0;
});

async function renderBanks() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MemoryRouter>
        <AdminBanks />
      </MemoryRouter>,
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function typeInto(selector: string, value: string) {
  const input = container?.querySelector(selector) as HTMLInputElement;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('AdminBanks', () => {
  it('lists, adds, edits, and activates or deactivates admin_banks only', async () => {
    await renderBanks();
    expect(container?.textContent).toContain('GTBank');
    expect(container?.textContent).toContain('0123456789');
    expect(container?.textContent).toContain('active');
    expect(tables).toContain('admin_banks');
    expect(tables).not.toContain('bank_accounts');

    await typeInto('[data-testid="admin-bank-name"]', 'Access Bank');
    await typeInto('[data-testid="admin-bank-account-name"]', 'KoolMovez Ops');
    await typeInto('[data-testid="admin-bank-account-number"]', '9988776655');
    const status = container?.querySelector('[data-testid="admin-bank-status"]') as HTMLSelectElement;
    await act(async () => {
      status.value = 'inactive';
      status.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      container?.querySelector('form')?.requestSubmit();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(writes[0]).toMatchObject({
      table: 'admin_banks',
      op: 'insert',
      payload: {
        bank_name: 'Access Bank',
        account_name: 'KoolMovez Ops',
        account_number: '9988776655',
        status: 'inactive',
      },
    });
    expect(container?.textContent).toContain('Access Bank');
    expect(container?.textContent).toContain('Company Naira account added.');

    const edit = container?.querySelector('[data-testid="admin-bank-row-1"] button');
    await act(async () => {
      edit?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await typeInto('[data-testid="admin-bank-account-name"]', 'KoolMovez Limited');
    await act(async () => {
      container?.querySelector('form')?.requestSubmit();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(writes.some((write) => write.op === 'update' && (write.payload as { account_name?: string }).account_name === 'KoolMovez Limited')).toBe(true);
    expect(container?.textContent).toContain('KoolMovez Limited');

    const deactivate = [...(container?.querySelectorAll('[data-testid="admin-bank-row-1"] button') ?? [])]
      .find((button) => button.textContent?.includes('Set inactive'));
    await act(async () => {
      deactivate?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(writes.some((write) => write.op === 'update' && (write.payload as { status?: string }).status === 'inactive' && write.id === '1')).toBe(true);
    expect(container?.textContent).toContain('Account set to inactive.');
    expect(tables.every((table) => table === 'admin_banks')).toBe(true);
  });
});
