import { readFileSync } from 'node:fs';
import path from 'node:path';
import { getCleanUrls, getTransformedRoutes } from '@vercel/routing-utils';
import type { GetRoutesProps, Route } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';
import { PUBLIC_PAGES, prerenderOutputPath } from '../src/seo/publicSite';

type HostingConfig = {
  cleanUrls?: boolean;
  trailingSlash?: boolean;
  redirects?: { source: string; destination: string }[];
  rewrites: { source: string; destination: string }[];
  headers?: { source: string; headers: { key: string; value: string }[] }[];
};

type Resolution =
  | { kind: 'file'; file: string }
  | { kind: 'not_found' }
  | { kind: 'passthrough' }
  | { kind: 'redirect'; status: number };

const config = JSON.parse(
  readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'),
) as HostingConfig;

/**
 * Signed-in screens. These have no prerendered HTML file, so Vercel must
 * rewrite them to the app shell. /exchange stays the exchange form.
 */
const APP_ROUTES = [
  '/exchange',
  '/login',
  '/admin',
  '/admin/telegram',
  '/dashboard',
  '/air',
  '/sea',
  '/air-freight',
  '/sea-freight',
  '/register',
  '/signup',
  '/profile',
  '/terms',
  '/privacy',
  '/home',
  '/forgot-password',
  '/reset-password',
  '/auth/confirm',
  '/support',
] as const;

const OUTPUT_FILES = [
  'index.html',
  'robots.txt',
  'sitemap.xml',
  'assets/app.js',
  ...PUBLIC_PAGES.filter((page) => page.path !== '/').map((page) => prerenderOutputPath(page.path)),
];

/**
 * Request path → output file, after the static builder applies cleanUrls.
 * cleanUrls rewrites each HTML output onto the extensionless path at build
 * time (`naira-to-rmb.html` is served at `/naira-to-rmb`, `index.html` at
 * `/index`). `/index.html` is no longer a file, which is why a rewrite whose
 * destination is `/index.html` fails `check` and becomes NOT_FOUND.
 */
function filesByRequestPath(outputFiles: readonly string[], cleanUrls: boolean): Map<string, string> {
  const paths = new Map<string, string>();
  if (!cleanUrls) {
    for (const file of outputFiles) {
      paths.set(`/${file}`, file);
      if (file === 'index.html') paths.set('/', file);
    }
    return paths;
  }

  const htmlPaths = outputFiles.filter((file) => file.endsWith('.html')).map((file) => `/${file}`);
  for (const entry of getCleanUrls(htmlPaths)) {
    paths.set(entry.clean, entry.html.slice(1));
  }
  if (outputFiles.includes('index.html')) paths.set('/', 'index.html');
  for (const file of outputFiles) {
    if (!file.endsWith('.html')) paths.set(`/${file}`, file);
  }
  return paths;
}

/**
 * Vercel checks the filesystem before rewrites. Rewrites then use `check`,
 * so the destination has to be a path that still exists. API paths that miss
 * both are left to their functions.
 */
function resolveStaticRequest(pathname: string, hosting: HostingConfig): Resolution {
  const cleanUrls = hosting.cleanUrls === true;
  const filesAt = filesByRequestPath(OUTPUT_FILES, cleanUrls);
  const transformed = getTransformedRoutes(routingProps(hosting));
  if (transformed.error || !transformed.routes) {
    throw new Error(transformed.error?.message ?? 'Vercel routing config produced no routes');
  }

  let sawFilesystem = false;
  for (const route of transformed.routes) {
    if (isFilesystemHandle(route)) {
      sawFilesystem = true;
      const hit = filesAt.get(pathname);
      if (hit) return { kind: 'file', file: hit };
      continue;
    }
    if (!route.src || !new RegExp(route.src).test(pathname)) continue;

    if (!sawFilesystem) {
      if (route.status && route.status >= 300 && route.status < 400) {
        return { kind: 'redirect', status: route.status };
      }
      continue;
    }

    if (!route.dest) continue;
    if ('check' in route && route.check) {
      const hit = filesAt.get(route.dest);
      if (!hit) continue;
      return { kind: 'file', file: hit };
    }
    return { kind: 'file', file: filesAt.get(route.dest) ?? route.dest };
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) return { kind: 'passthrough' };
  return { kind: 'not_found' };
}

function routingProps(hosting: HostingConfig): GetRoutesProps {
  return {
    cleanUrls: hosting.cleanUrls,
    trailingSlash: hosting.trailingSlash,
    rewrites: hosting.rewrites,
    redirects: hosting.redirects,
    headers: hosting.headers,
  };
}

function isFilesystemHandle(route: Route): boolean {
  return 'handle' in route && route.handle === 'filesystem';
}

describe('public file hosting', () => {
  it('serves prerendered pages, robots.txt, and sitemap.xml ahead of the app shell', () => {
    const sources = config.rewrites.map((rule) => rule.source);
    const catchAll = sources.at(-1) ?? '';
    expect(catchAll).toContain('api/');
    expect(catchAll).toContain('robots');
    expect(catchAll).toContain('sitemap');
    expect(config.rewrites.at(-1)?.destination).toBe('/index.html');
    // .html rewrite destinations are only files when cleanUrls is off.
    // With cleanUrls, Vercel removes the extension before `check` runs.
    expect(config.cleanUrls).not.toBe(true);

    for (const page of PUBLIC_PAGES) {
      if (page.path === '/') continue;
      const rewrite = config.rewrites.find((rule) => rule.source === page.path);
      expect(rewrite?.destination).toBe(`/${prerenderOutputPath(page.path)}`);
      expect(sources.indexOf(page.path)).toBeLessThan(sources.length - 1);
    }

    const joined = JSON.stringify(config.redirects ?? []);
    expect(joined).not.toContain('/api');
    expect(joined).not.toContain('/exchange');
    expect(joined).not.toContain('koolmovez.com');
  });

  it('does not let the app-shell rewrite claim robots.txt, sitemap.xml, or API paths', () => {
    const source = config.rewrites.at(-1)?.source ?? '';
    const pattern = new RegExp(`^${source}$`);
    expect(pattern.test('/robots.txt')).toBe(false);
    expect(pattern.test('/sitemap.xml')).toBe(false);
    expect(pattern.test('/api/telegram')).toBe(false);
    expect(pattern.test('/api/telegram-worker')).toBe(false);
    expect(pattern.test('/login')).toBe(true);
    expect(pattern.test('/exchange')).toBe(true);
  });

  it('serves app routes as index.html and public routes as their own files', () => {
    for (const route of APP_ROUTES) {
      expect(resolveStaticRequest(route, config), route).toEqual({ kind: 'file', file: 'index.html' });
    }

    for (const page of PUBLIC_PAGES) {
      expect(resolveStaticRequest(page.path, config), page.path).toEqual({
        kind: 'file',
        file: prerenderOutputPath(page.path),
      });
    }

    expect(resolveStaticRequest('/robots.txt', config)).toEqual({ kind: 'file', file: 'robots.txt' });
    expect(resolveStaticRequest('/sitemap.xml', config)).toEqual({ kind: 'file', file: 'sitemap.xml' });
    expect(resolveStaticRequest('/assets/app.js', config)).toEqual({ kind: 'file', file: 'assets/app.js' });
    expect(resolveStaticRequest('/naira-to-rmb.html', config)).toEqual({
      kind: 'file',
      file: 'naira-to-rmb.html',
    });
    expect(resolveStaticRequest('/api/telegram', config)).toEqual({ kind: 'passthrough' });
    expect(resolveStaticRequest('/api/telegram-worker', config)).toEqual({ kind: 'passthrough' });
    expect(resolveStaticRequest('/api/passkeys', config)).toEqual({ kind: 'passthrough' });
  });

  it('reproduces the cleanUrls outage: app routes 404 while public files still resolve', () => {
    const outage: HostingConfig = { ...config, cleanUrls: true };

    for (const route of APP_ROUTES) {
      expect(resolveStaticRequest(route, outage), route).toEqual({ kind: 'not_found' });
    }

    for (const page of PUBLIC_PAGES) {
      expect(resolveStaticRequest(page.path, outage), page.path).toEqual({
        kind: 'file',
        file: prerenderOutputPath(page.path),
      });
    }

    expect(resolveStaticRequest('/robots.txt', outage)).toEqual({ kind: 'file', file: 'robots.txt' });
    expect(resolveStaticRequest('/sitemap.xml', outage)).toEqual({ kind: 'file', file: 'sitemap.xml' });
    expect(resolveStaticRequest('/api/telegram', outage)).toEqual({ kind: 'passthrough' });
    expect(resolveStaticRequest('/index.html', outage).kind).toBe('redirect');
    expect(resolveStaticRequest('/naira-to-rmb.html', outage).kind).toBe('redirect');
  });
});
