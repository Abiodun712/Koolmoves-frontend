/**
 * Signed-in customer places.
 *
 * Dashboard stays at /home. That is already the post-login, password-reset,
 * and installed-app landing, and it already holds personal details plus
 * Recent notifications.
 *
 * Exchange, Air, and Sea have their own paths. Older bookmarks still open the
 * same screen they opened before.
 */
export const DASHBOARD_PATH = '/home';
export const EXCHANGE_PATH = '/exchange';
export const AIR_PATH = '/air';
export const SEA_PATH = '/sea';
export const PROFILE_PATH = '/profile';
export const SUPPORT_PATH = '/support';

export const LEGACY_EXCHANGE_PATH = '/dashboard';
export const LEGACY_AIR_PATH = '/air-freight';
export const LEGACY_SEA_PATH = '/sea-freight';

const CANONICAL_CUSTOMER_PATHS: Record<string, string> = {
  [DASHBOARD_PATH]: DASHBOARD_PATH,
  [EXCHANGE_PATH]: EXCHANGE_PATH,
  [AIR_PATH]: AIR_PATH,
  [SEA_PATH]: SEA_PATH,
  [PROFILE_PATH]: PROFILE_PATH,
  [SUPPORT_PATH]: SUPPORT_PATH,
  [LEGACY_EXCHANGE_PATH]: EXCHANGE_PATH,
  [LEGACY_AIR_PATH]: AIR_PATH,
  [LEGACY_SEA_PATH]: SEA_PATH,
};

/**
 * In-app page a customer may return to after signing in.
 * Legacy exchange, air, and sea URLs are normalized so login does not stop on a redirect.
 * External and unknown paths are rejected.
 */
export function customerReturnPath(next: string | null | undefined): string | null {
  if (typeof next !== 'string') return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('://')) {
    return null;
  }
  const path = trimmed.split(/[?#]/, 1)[0];
  if (path.length > 1 && path.endsWith('/')) return null;
  return CANONICAL_CUSTOMER_PATHS[path] ?? null;
}

/** Login URL that returns the customer to the page they asked for. */
export function loginPathFor(pathname: string): string {
  const next = customerReturnPath(pathname);
  if (!next) return '/login';
  return `/login?next=${encodeURIComponent(next)}`;
}

/** Admins always open the admin area. Customers open Dashboard unless they were heading to a customer page. */
export function postLoginDestination(role: string | null | undefined, next: string | null | undefined): string {
  if (role === 'admin') return '/admin';
  return customerReturnPath(next) ?? DASHBOARD_PATH;
}

export function customerNavActive(itemPath: string, pathname: string): boolean {
  if (itemPath === DASHBOARD_PATH) {
    return pathname === DASHBOARD_PATH || pathname === PROFILE_PATH || pathname === SUPPORT_PATH;
  }
  if (itemPath === EXCHANGE_PATH) {
    return pathname === EXCHANGE_PATH || pathname === LEGACY_EXCHANGE_PATH;
  }
  if (itemPath === AIR_PATH) {
    return pathname === AIR_PATH || pathname === LEGACY_AIR_PATH;
  }
  if (itemPath === SEA_PATH) {
    return pathname === SEA_PATH || pathname === LEGACY_SEA_PATH;
  }
  return pathname === itemPath;
}
