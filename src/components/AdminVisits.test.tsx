import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatVisitDay, groupPageViews } from '../lib/visitDisplay';
import AdminVisits from './AdminVisits';

const rows = [
  { view_day: '2026-12-05', page_path: '/', view_count: 4, user_id: 'should-not-render', email: 'ada@example.com' },
  { view_day: '2026-12-05', page_path: '/signup', view_count: 2 },
  { view_day: '2026-12-04', page_path: '/naira-to-rmb', view_count: 3 },
  { view_day: '2026-12-05', page_path: '/person@example.com', view_count: 9 },
  { view_day: '2026-12-05', page_path: '/admin/visits', view_count: 8 },
];

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn(async () => {}) }),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: () => {
      const builder = {
        select() {
          return builder;
        },
        gte() {
          return builder;
        },
        order() {
          return builder;
        },
        then(onFulfilled: (value: { data: unknown; error: null }) => unknown) {
          return Promise.resolve({ data: rows, error: null }).then(onFulfilled);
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

describe('AdminVisits', () => {
  it('totals known pages by day and drops anything that identifies a person', () => {
    expect(formatVisitDay('2026-12-05')).toBe('5 Dec 2026 UTC');
    const groups = groupPageViews(rows);
    expect(groups).toEqual([
      {
        day: '2026-12-05',
        total: 6,
        pages: [
          { path: '/', label: 'Home', count: 4 },
          { path: '/signup', label: 'Sign up', count: 2 },
        ],
      },
      {
        day: '2026-12-04',
        total: 3,
        pages: [{ path: '/naira-to-rmb', label: 'Naira to RMB', count: 3 }],
      },
    ]);
  });

  it('shows day totals on a phone and does not mention Telegram delivery of visits', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <MemoryRouter>
          <AdminVisits />
        </MemoryRouter>,
      );
    });
    const text = container.textContent ?? '';
    expect(text).toContain('5 Dec 2026 UTC');
    expect(text).toContain('Home');
    expect(text).toContain('Sign up');
    expect(text).toContain('6 page opens');
    expect(text).toContain('Naira to RMB');
    expect(text).toContain('not a list of people');
    expect(text).toContain('Opens are not sent to Telegram');
    expect(text).not.toContain('ada@example.com');
    expect(text).not.toContain('should-not-render');
    expect(text).not.toContain('/admin/visits');
    expect(container.querySelector('a[href="/admin/registrations"]')).not.toBeNull();
  });
});
