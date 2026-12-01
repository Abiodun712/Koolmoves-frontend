/**
 * Public marketing pages Google should index.
 *
 * /exchange, /air, and /sea are signed-in product screens. /air-freight and
 * /sea-freight already redirect to those screens. They are not a second copy
 * of the marketing pages, so the search URLs are the only public URLs.
 */

export const CANONICAL_ORIGIN = 'https://www.koolmovez.com';

export const APP_SHELL_TITLE = 'KoolMovez';

export const APP_SHELL_DESCRIPTION =
  'KoolMovez — exchange RMB and move goods from China to Nigeria. Air freight, sea freight, and a simple digital process.';

export const ROBOTS_TXT = `User-agent: *
Allow: /

Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml
`;

export type PublicPath =
  | '/'
  | '/naira-to-rmb'
  | '/air-freight-china-to-nigeria'
  | '/sea-freight-china-to-nigeria'
  | '/importer-guide';

export type PublicPage = {
  path: PublicPath;
  title: string;
  description: string;
  h1: string;
};

export const PUBLIC_PAGES: readonly PublicPage[] = [
  {
    path: '/',
    title: 'KoolMovez — Naira to RMB and China to Nigeria Shipping',
    description:
      'Naira to RMB exchange and China to Nigeria shipping for Nigerian importers. Air or sea options for China importation.',
    h1: 'Naira to RMB. China to Nigeria Shipping. One Kool Platform.',
  },
  {
    path: '/naira-to-rmb',
    title: 'Naira to RMB Exchange for Nigerian Importers | KoolMovez',
    description:
      'Exchange Naira to RMB (yuan) for paying suppliers in China. A clear process for Nigerian importers.',
    h1: 'Naira to RMB exchange for Nigerian importers',
  },
  {
    path: '/air-freight-china-to-nigeria',
    title: 'Air Freight from China to Nigeria | KoolMovez',
    description:
      'Air freight from China to Nigeria for importers who prefer air over sea. Warehouse handover and Nigeria pickup, explained clearly.',
    h1: 'Air freight from China to Nigeria',
  },
  {
    path: '/sea-freight-china-to-nigeria',
    title: 'Sea Freight from China to Nigeria | KoolMovez',
    description:
      'Sea freight from China to Nigeria for larger or less urgent shipments. Warehouse handover and Nigeria pickup, explained clearly.',
    h1: 'Sea freight from China to Nigeria',
  },
  {
    path: '/importer-guide',
    title: 'How to Ship from China to Nigeria | KoolMovez',
    description:
      'A plain guide for Nigerian importers: warehouse handover in China, air versus sea, and pickup in Nigeria.',
    h1: 'How to ship from China to Nigeria',
  },
] as const;

export const PUBLIC_NAV = [
  { href: '/', label: 'Home' },
  { href: '/naira-to-rmb', label: 'Naira to RMB' },
  { href: '/air-freight-china-to-nigeria', label: 'Air Freight' },
  { href: '/sea-freight-china-to-nigeria', label: 'Sea Freight' },
  { href: '/importer-guide', label: 'Importer Guide' },
] as const;

const PUBLIC_PATHS = new Set<string>(PUBLIC_PAGES.map((page) => page.path));

export function publicPage(path: PublicPath): PublicPage {
  const page = PUBLIC_PAGES.find((item) => item.path === path);
  if (!page) throw new Error(`Missing public page ${path}`);
  return page;
}

export function canonicalUrl(path: PublicPath): string {
  if (path === '/') return `${CANONICAL_ORIGIN}/`;
  return `${CANONICAL_ORIGIN}${path}`;
}

export function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

export function isPublicMarketingPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(normalizePathname(pathname));
}

export function pageForPath(pathname: string): PublicPage | null {
  const path = normalizePathname(pathname);
  return PUBLIC_PAGES.find((page) => page.path === path) ?? null;
}

/** Built file for a public URL. Home stays index.html so `/` is the prerendered page. */
export function prerenderOutputPath(path: PublicPath): string {
  if (path === '/') return 'index.html';
  return `${path.slice(1)}.html`;
}

export function renderSitemapXml(pages: readonly PublicPage[] = PUBLIC_PAGES): string {
  const body = pages
    .map((page) => `  <url><loc>${canonicalUrl(page.path)}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function escapeText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(value: string): string {
  return escapeText(value).replaceAll('"', '&quot;');
}

/**
 * Put the public title, description, canonical, and body into a Vite index shell.
 * The result is the document a no-JS fetch returns.
 */
export function injectPrerenderedHtml(template: string, page: PublicPage, bodyHtml: string): string {
  if (!bodyHtml.includes(page.h1)) {
    throw new Error(`Prerendered body for ${page.path} is missing its H1`);
  }
  const title = template.match(/<title>[\s\S]*?<\/title>/);
  if (!title) throw new Error('HTML shell is missing <title>');
  const description = template.match(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/);
  if (!description) throw new Error('HTML shell is missing meta description');
  const root = template.match(/<div id="root">\s*<\/div>/);
  if (!root) throw new Error('HTML shell is missing an empty #root');

  const headTags = [
    `<link rel="canonical" href="${canonicalUrl(page.path)}" />`,
    '<meta name="robots" content="index, follow" />',
  ].join('\n    ');

  return template
    .replace(title[0], `<title>${escapeText(page.title)}</title>`)
    .replace(description[0], `<meta name="description" content="${escapeAttr(page.description)}" />`)
    .replace('</head>', `\n    ${headTags}\n  </head>`)
    .replace(root[0], `<div id="root">${bodyHtml}</div>`);
}
