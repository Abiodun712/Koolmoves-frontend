import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatRegistrationTime } from '../lib/registrationDisplay';
import AdminRegistrations from './AdminRegistrations';

const rows = [
  {
    user_id: '11111111-1111-4111-8111-111111111111',
    full_name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+2348000000000',
    km_id: 'KM-A2B3',
    registered_at: '2026-12-05T18:04:00.000Z',
  },
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    full_name: 'Grace Hopper',
    email: 'grace@example.com',
    phone: '+2348111111111',
    km_id: 'KM-H4P9',
    registered_at: '2026-12-04T09:00:00.000Z',
  },
];

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn(async () => {}) }),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      const result = table === 'profiles'
        ? { data: rows, error: null }
        : { data: null, error: { message: 'missing' } };
      const builder = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        then(onFulfilled: (value: { data: unknown; error: unknown }) => unknown) {
          return Promise.resolve(result).then(onFulfilled);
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

async function renderPage() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MemoryRouter>
        <AdminRegistrations />
      </MemoryRouter>,
    );
  });
}

describe('AdminRegistrations', () => {
  it('formats the saved time in UTC', () => {
    expect(formatRegistrationTime('2026-12-05T18:04:00.000Z')).toBe('5 Dec 2026, 18:04 UTC');
    expect(formatRegistrationTime(null)).toBe('Time not recorded');
  });

  it('lists name, email, phone, KM ID, and time, and can filter on a phone', async () => {
    await renderPage();
    const text = container?.textContent ?? '';
    expect(text).toContain('Ada Lovelace');
    expect(text).toContain('ada@example.com');
    expect(text).toContain('+2348000000000');
    expect(text).toContain('KM-A2B3');
    expect(text).toContain('5 Dec 2026, 18:04 UTC');
    expect(text).toContain('Grace Hopper');
    expect(text).toContain('not posted to the public channel');
    expect(text).not.toContain('11111111-1111-4111-8111-111111111111');
    expect(container?.querySelector('a[href="/admin/visits"]')).not.toBeNull();
    expect(container?.querySelector('a[href="/admin"]')).not.toBeNull();

    const input = container?.querySelector('input');
    if (!(input instanceof HTMLInputElement)) throw new Error('search missing');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'KM-H4P9');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container?.textContent).toContain('Grace Hopper');
    expect(container?.textContent).not.toContain('Ada Lovelace');
  });
});
