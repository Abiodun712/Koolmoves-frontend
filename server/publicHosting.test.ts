import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PUBLIC_PAGES, prerenderOutputPath } from '../src/seo/publicSite';

type HostingConfig = {
  cleanUrls?: boolean;
  redirects?: { source: string; destination: string }[];
  rewrites: { source: string; destination: string }[];
};

const config = JSON.parse(
  readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'),
) as HostingConfig;

describe('public file hosting', () => {
  it('serves prerendered pages, robots.txt, and sitemap.xml ahead of the app shell', () => {
    const sources = config.rewrites.map((rule) => rule.source);
    const catchAll = sources.at(-1) ?? '';
    expect(catchAll).toContain('api/');
    expect(catchAll).toContain('robots');
    expect(catchAll).toContain('sitemap');
    expect(config.rewrites.at(-1)?.destination).toBe('/index.html');
    expect(config.cleanUrls).toBe(true);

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
});
