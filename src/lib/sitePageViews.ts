import { supabase } from './supabaseClient';

/**
 * Pages whose opens are counted. The same list is enforced in
 * supabase/admin_registrations_and_page_views.sql. Query strings are never stored.
 */
export const PAGE_VIEW_PATHS = [
  '/',
  '/naira-to-rmb',
  '/air-freight-china-to-nigeria',
  '/sea-freight-china-to-nigeria',
  '/importer-guide',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/home',
  '/profile',
  '/support',
  '/exchange',
  '/air',
  '/sea',
] as const;

export const PAGE_VIEW_LABELS: Record<(typeof PAGE_VIEW_PATHS)[number], string> = {
  '/': 'Home',
  '/naira-to-rmb': 'Naira to RMB',
  '/air-freight-china-to-nigeria': 'Air freight (public)',
  '/sea-freight-china-to-nigeria': 'Sea freight (public)',
  '/importer-guide': 'Importer guide',
  '/login': 'Sign in',
  '/signup': 'Sign up',
  '/forgot-password': 'Forgot password',
  '/reset-password': 'Reset password',
  '/home': 'Dashboard',
  '/profile': 'Profile',
  '/support': 'Support',
  '/exchange': 'Exchange',
  '/air': 'Air freight',
  '/sea': 'Sea freight',
};

/** Older URLs that render the same screen. Count the screen, not both URLs. */
export const PAGE_VIEW_ALIASES: Record<string, (typeof PAGE_VIEW_PATHS)[number]> = {
  '/dashboard': '/exchange',
  '/air-freight': '/air',
  '/sea-freight': '/sea',
  '/auth/confirm': '/reset-password',
};

const CANONICAL = new Set<string>(PAGE_VIEW_PATHS);

let lastPath = '';
let lastAt = 0;

export function resetPageViewDedupe(): void {
  lastPath = '';
  lastAt = 0;
}

/** Canonical page, or null when the open must not be counted. */
export function pageViewPath(pathname: string): string | null {
  if (typeof pathname !== 'string') return null;
  const cut = pathname.split(/[?#]/, 1)[0] ?? '';
  if (!cut.startsWith('/') || cut.startsWith('//') || cut.includes('\\') || cut.includes('://')) return null;
  let path = cut.length > 1 && cut.endsWith('/') ? cut.slice(0, -1) : cut;
  if (path.startsWith('/admin')) return null;
  path = PAGE_VIEW_ALIASES[path] ?? path;
  if (!CANONICAL.has(path)) return null;
  return path;
}

export function pageViewLabel(path: string): string {
  if (Object.prototype.hasOwnProperty.call(PAGE_VIEW_LABELS, path)) {
    return PAGE_VIEW_LABELS[path as (typeof PAGE_VIEW_PATHS)[number]];
  }
  return path;
}

/**
 * Count one open of this page. A repeated effect for the same page inside one
 * second counts once. Admin pages, unknown paths, and query strings are ignored.
 * A failed write does not affect the page the person is looking at.
 */
export async function recordSitePageView(pathname: string, now = Date.now()): Promise<void> {
  const path = pageViewPath(pathname);
  if (!path) return;
  if (path === lastPath && now - lastAt < 1000) return;
  lastPath = path;
  lastAt = now;
  try {
    await supabase.rpc('record_site_page_view', { page_path: path });
  } catch {
    // The count is optional. The page still opens when the table is missing.
  }
}
