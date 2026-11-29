import { describe, expect, it } from 'vitest';
import { renderPublicPage } from './renderPublicPage';
import {
  CANONICAL_ORIGIN,
  PUBLIC_PAGES,
  ROBOTS_TXT,
  canonicalUrl,
  injectPrerenderedHtml,
  prerenderOutputPath,
  renderSitemapXml,
} from './publicSite';

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    }),
  });
}

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="description" content="KoolMovez — exchange RMB and move goods from China to Nigeria. Air freight, sea freight, and a simple digital process." />
    <title>KoolMovez</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`;

const PHRASES: Record<(typeof PUBLIC_PAGES)[number]['path'], string[]> = {
  '/': [
    'KoolMovez',
    'Naira to RMB',
    'China to Nigeria',
    'air freight',
    'sea freight',
    'Nigerian importers',
    'China importation',
    'Built for Nigerian importers handling China importation. Exchange Naira to RMB here, then use China to Nigeria shipping by air freight or sea freight.',
  ],
  '/naira-to-rmb': ['Naira to RMB', 'Naira to yuan', 'RMB exchange Nigeria', 'pay suppliers in China', 'Alipay', 'WeChat'],
  '/air-freight-china-to-nigeria': [
    'air freight China to Nigeria',
    'ship from China to Nigeria by air',
    'China warehouse handover',
  ],
  '/sea-freight-china-to-nigeria': [
    'sea freight China to Nigeria',
    'ship from China to Nigeria by sea',
    'China warehouse handover',
  ],
  '/importer-guide': [
    'ship from China to Nigeria',
    'import from China to Nigeria',
    'air vs sea freight Nigeria',
    'China importation',
    'It is written for people doing China importation who need a clear path from paying a supplier to shipping goods to Nigeria.',
  ],
};

const PRIVATE_PATHS = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/admin',
  '/home',
  '/dashboard',
  '/exchange',
  '/air',
  '/air-freight',
  '/sea',
  '/sea-freight',
  '/profile',
  '/support',
  '/api',
  '/terms',
  '/privacy',
];

describe('public search files', () => {
  it('ships robots.txt as the recommended text, not an HTML shell', () => {
    expect(ROBOTS_TXT).toBe(`User-agent: *
Allow: /

Sitemap: https://www.koolmovez.com/sitemap.xml
`);
    expect(ROBOTS_TXT).not.toMatch(/<html|<!doctype|content-disposition/i);
  });

  it('lists only the real public www URLs in the sitemap', () => {
    const xml = renderSitemapXml();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toEqual(PUBLIC_PAGES.map((page) => canonicalUrl(page.path)));
    expect(new Set(locs).size).toBe(locs.length);
    for (const loc of locs) {
      expect(loc.startsWith(`${CANONICAL_ORIGIN}/`) || loc === `${CANONICAL_ORIGIN}/`).toBe(true);
      expect(loc.startsWith('https://koolmovez.com')).toBe(false);
    }
    for (const banned of PRIVATE_PATHS) {
      expect(xml).not.toContain(`<loc>${CANONICAL_ORIGIN}${banned}</loc>`);
      expect(xml).not.toContain(`<loc>${CANONICAL_ORIGIN}${banned}/</loc>`);
    }
    expect(xml).not.toMatch(/<html|content-disposition/i);
  });

  it('gives each public page one canonical file and a unique title', () => {
    expect(PUBLIC_PAGES.map((page) => page.title)).toEqual([
      'KoolMovez — Naira to RMB and China to Nigeria Shipping',
      'Naira to RMB Exchange for Nigerian Importers | KoolMovez',
      'Air Freight from China to Nigeria | KoolMovez',
      'Sea Freight from China to Nigeria | KoolMovez',
      'How to Ship from China to Nigeria | KoolMovez',
    ]);
    expect(PUBLIC_PAGES[0]?.description).toBe(
      'Naira to RMB exchange and China to Nigeria shipping for Nigerian importers. Air or sea options for China importation.',
    );
    expect(new Set(PUBLIC_PAGES.map((page) => page.title)).size).toBe(PUBLIC_PAGES.length);
    expect(new Set(PUBLIC_PAGES.map((page) => page.description)).size).toBe(PUBLIC_PAGES.length);
    expect(prerenderOutputPath('/')).toBe('index.html');
    expect(PUBLIC_PAGES.filter((page) => page.path !== '/').map((page) => prerenderOutputPath(page.path))).toEqual([
      'naira-to-rmb.html',
      'air-freight-china-to-nigeria.html',
      'sea-freight-china-to-nigeria.html',
      'importer-guide.html',
    ]);
  });
});

describe('prerendered public HTML', () => {
  it('includes the title, description, canonical, H1, and body copy without JavaScript', () => {
    for (const page of PUBLIC_PAGES) {
      const body = renderPublicPage(page.path);
      const html = injectPrerenderedHtml(SHELL, page, body);
      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`<meta name="description" content="${page.description}" />`);
      expect(html).toContain(`<link rel="canonical" href="${canonicalUrl(page.path)}" />`);
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(html).toContain(page.h1);
      expect(body).not.toContain('<title>');
      expect(html).not.toMatch(/content-disposition/i);
      for (const phrase of PHRASES[page.path]) {
        expect(html).toContain(phrase);
      }
      if (page.path !== '/') {
        expect(html).not.toContain('₦20,000');
        expect(html.toLowerCase()).not.toContain('testimonial');
      }
    }
  });

  it('puts China to Nigeria in the homepage title and in the prerendered body', () => {
    const home = PUBLIC_PAGES[0];
    const html = injectPrerenderedHtml(SHELL, home, renderPublicPage('/'));
    expect(home.title).toContain('China to Nigeria');
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
    expect(title).toContain('China to Nigeria');
    expect(html).toContain('China to Nigeria');
    expect(html).not.toContain('China → → Nigeria');
  });
});
