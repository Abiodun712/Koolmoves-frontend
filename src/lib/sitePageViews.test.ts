import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));

vi.mock('./supabaseClient', () => ({
  supabase: { rpc },
}));

import { pageViewPath, recordSitePageView, resetPageViewDedupe } from './sitePageViews';

describe('page view paths', () => {
  beforeEach(() => {
    resetPageViewDedupe();
    rpc.mockClear();
  });

  it('counts known pages and drops admin, unknown, and query strings', () => {
    expect(pageViewPath('/')).toBe('/');
    expect(pageViewPath('/naira-to-rmb/')).toBe('/naira-to-rmb');
    expect(pageViewPath('/dashboard')).toBe('/exchange');
    expect(pageViewPath('/air-freight')).toBe('/air');
    expect(pageViewPath('/sea-freight')).toBe('/sea');
    expect(pageViewPath('/auth/confirm')).toBe('/reset-password');
    expect(pageViewPath('/signup?ref=person@example.com')).toBe('/signup');
    expect(pageViewPath('/reset-password#access_token=secret')).toBe('/reset-password');
    expect(pageViewPath('/admin')).toBeNull();
    expect(pageViewPath('/admin/registrations')).toBeNull();
    expect(pageViewPath('/admin/visits')).toBeNull();
    expect(pageViewPath('//evil.example')).toBeNull();
    expect(pageViewPath('/terms')).toBeNull();
    expect(pageViewPath('/person@example.com')).toBeNull();
  });

  it('records the canonical page once and never sends a query or an admin path', async () => {
    await recordSitePageView('/signup?ref=person@example.com', 1_000);
    await recordSitePageView('/signup', 1_500);
    await recordSitePageView('/admin/visits?user=person@example.com', 1_600);
    await recordSitePageView('/home', 2_000);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, 'record_site_page_view', { page_path: '/signup' });
    expect(rpc).toHaveBeenNthCalledWith(2, 'record_site_page_view', { page_path: '/home' });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('person@example.com');
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('/admin');
  });

  it('counts the same page again after the duplicate window', async () => {
    await recordSitePageView('/login', 5_000);
    await recordSitePageView('/login', 6_000);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('ignores a failed count', async () => {
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(recordSitePageView('/sea', 9_000)).resolves.toBeUndefined();
  });
});
