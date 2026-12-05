import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const auth = vi.hoisted(() => ({
  user: { id: 'user-1' } as { id: string } | null,
  role: 'customer' as string | null,
}));

vi.mock('./contexts/AuthContext', () => ({
  useAuth: () => ({
    user: auth.user,
    profile: {
      user_id: 'user-1',
      km_id: 'KM1',
      full_name: 'Ada',
      email: 'ada@example.com',
      phone: '0801',
      role: 'customer',
    },
    role: auth.role,
    loading: false,
    recoveryPending: false,
    logout: async () => {},
    finishPasswordRecovery: () => {},
  }),
}));

vi.mock('./pages/HomeDashboard', () => ({
  default: () => <div>Dashboard page</div>,
}));

vi.mock('./components/UserDashboard', () => ({
  default: () => <div>Exchange form</div>,
}));

vi.mock('./pages/AirFreightPlaceholder', () => ({
  default: () => <div>Air freight form</div>,
}));

vi.mock('./pages/SeaFreightPlaceholder', () => ({
  default: () => <div>Sea freight form</div>,
}));

vi.mock('./pages/Profile', () => ({
  default: () => <div>Profile page</div>,
}));

vi.mock('./components/AdminDashboard', () => ({
  default: () => <div>Admin area</div>,
}));

vi.mock('./components/AdminAirFreight', () => ({
  default: () => <div>Admin air</div>,
}));

vi.mock('./components/AdminSeaFreight', () => ({
  default: () => <div>Admin sea</div>,
}));

vi.mock('./components/AdminShippingRequests', () => ({
  default: () => <div>Admin shipping</div>,
}));

vi.mock('./components/AdminTelegram', () => ({
  default: () => <div>Admin telegram</div>,
}));

vi.mock('./components/AdminRegistrations', () => ({
  default: () => <div>Admin registrations</div>,
}));

vi.mock('./components/AdminVisits', () => ({
  default: () => <div>Admin visits</div>,
}));

vi.mock('./lib/sitePageViews', () => ({
  recordSitePageView: vi.fn(async () => {}),
}));

vi.mock('./pages/Login', async () => {
  const { useLocation } = await import('react-router-dom');
  return {
    default: function LoginProbe() {
      const location = useLocation();
      return <div>Login destination {location.search}</div>;
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

async function renderAt(path: string) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
  });
}

function navLabels() {
  return [...(container?.querySelectorAll('nav a') ?? [])].map((link) => link.textContent?.trim());
}

async function clickNav(label: string) {
  const link = [...(container?.querySelectorAll('nav a') ?? [])].find((item) => item.textContent?.trim() === label);
  await act(async () => {
    link?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  });
}

describe('signed-in customer navigation', () => {
  beforeEach(() => {
    auth.user = { id: 'user-1' };
    auth.role = 'customer';
  });

  afterEach(async () => {
    if (root) {
      const mounted = root;
      await act(async () => mounted.unmount());
    }
    container?.remove();
    root = null;
    container = null;
  });

  it('offers Dashboard, Exchange, Air, and Sea and moves among those pages', async () => {
    await renderAt('/home');
    expect(navLabels()).toEqual(expect.arrayContaining(['Dashboard', 'Exchange', 'Air', 'Sea']));
    expect(container?.textContent).toContain('Dashboard page');
    expect(container?.querySelector('a[href="/home"][aria-current="page"]')).not.toBeNull();

    await clickNav('Exchange');
    expect(container?.textContent).toContain('Exchange form');
    expect(container?.textContent).not.toContain('Dashboard page');
    expect(container?.querySelector('a[href="/exchange"][aria-current="page"]')).not.toBeNull();

    await clickNav('Air');
    expect(container?.textContent).toContain('Air freight form');
    expect(container?.querySelector('a[href="/air"][aria-current="page"]')).not.toBeNull();

    await clickNav('Sea');
    expect(container?.textContent).toContain('Sea freight form');
    expect(container?.querySelector('a[href="/sea"][aria-current="page"]')).not.toBeNull();

    await clickNav('Dashboard');
    expect(container?.textContent).toContain('Dashboard page');
    expect(container?.textContent).not.toContain('Sea freight form');
  });

  it('keeps old exchange, air, and sea URLs on those same pages', async () => {
    await renderAt('/dashboard');
    expect(container?.textContent).toContain('Exchange form');
    expect(container?.textContent).not.toContain('Dashboard page');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/air-freight');
    expect(container?.textContent).toContain('Air freight form');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/sea-freight');
    expect(container?.textContent).toContain('Sea freight form');
  });

  it('keeps the public freight and exchange pages separate from the signed-in forms', async () => {
    auth.user = null;
    await renderAt('/naira-to-rmb');
    expect(container?.querySelector('h1')?.textContent).toBe('Naira to RMB exchange for Nigerian importers');
    expect(container?.textContent).not.toContain('Exchange form');
    expect(document.title).toBe('Naira to RMB Exchange for Nigerian Importers | KoolMovez');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/air-freight-china-to-nigeria');
    expect(container?.querySelector('h1')?.textContent).toBe('Air freight from China to Nigeria');
    expect(container?.textContent).not.toContain('Air freight form');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/sea-freight-china-to-nigeria');
    expect(container?.querySelector('h1')?.textContent).toBe('Sea freight from China to Nigeria');
    expect(container?.textContent).not.toContain('Sea freight form');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/air-freight');
    expect(container?.textContent).toContain('Login destination');
    expect(container?.textContent).toContain('next=%2Fair');
  });

  it('sends a signed-out exchange visit to login and remembers the exchange page', async () => {
    auth.user = null;
    await renderAt('/exchange');
    expect(container?.textContent).toContain('Login destination');
    expect(container?.textContent).toContain('next=%2Fexchange');
    expect(container?.textContent).not.toContain('Exchange form');
    expect(container?.textContent).not.toContain('Dashboard page');
  });

  it('does not put the customer navigation on the admin area', async () => {
    auth.role = 'admin';
    await renderAt('/admin');
    expect(navLabels()).not.toEqual(expect.arrayContaining(['Dashboard', 'Exchange', 'Air', 'Sea']));
    expect(container?.textContent).not.toContain('Dashboard page');
    expect(container?.textContent).not.toContain('Recent notifications');
  });

  it('opens registrations and visits for an admin and keeps a customer out', async () => {
    auth.role = 'admin';
    await renderAt('/admin/registrations');
    expect(container?.textContent).toContain('Admin registrations');
    expect(container?.textContent).not.toContain('Dashboard page');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/admin/visits');
    expect(container?.textContent).toContain('Admin visits');

    auth.role = 'customer';
    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/admin/registrations');
    expect(container?.textContent).toContain('Dashboard page');
    expect(container?.textContent).not.toContain('Admin registrations');

    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    await renderAt('/admin/visits');
    expect(container?.textContent).toContain('Dashboard page');
    expect(container?.textContent).not.toContain('Admin visits');
  });
});
