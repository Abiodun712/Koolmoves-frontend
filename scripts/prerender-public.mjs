import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const vite = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { renderPublicPage } = await vite.ssrLoadModule('/src/seo/renderPublicPage.tsx');
  const site = await vite.ssrLoadModule('/src/seo/publicSite.ts');
  const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  if (!template.includes('<div id="root"></div>') && !template.includes('<div id="root">\n    </div>') && !/<div id="root">\s*<\/div>/.test(template)) {
    throw new Error('dist/index.html has no empty #root. Refusing to prerender over an app shell that already has content.');
  }

  for (const page of site.PUBLIC_PAGES) {
    const body = renderPublicPage(page.path);
    const html = site.injectPrerenderedHtml(template, page, body);
    if (!html.includes(`<title>${page.title}</title>`)) {
      throw new Error(`Prerendered HTML for ${page.path} is missing its title`);
    }
    if (page.path === '/' && !html.includes('China to Nigeria')) {
      throw new Error('Homepage prerender is missing China to Nigeria');
    }
    if (html.includes('content-disposition')) {
      throw new Error(`Prerendered HTML for ${page.path} looks like a download header, not a document`);
    }
    const output = path.join(dist, site.prerenderOutputPath(page.path));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, html);
  }

  fs.writeFileSync(path.join(dist, 'robots.txt'), site.ROBOTS_TXT);
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), site.renderSitemapXml());

  const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
  const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
  if (robots.includes('<html') || sitemap.includes('<html') || sitemap.includes('index.html')) {
    throw new Error('robots.txt or sitemap.xml was written as HTML');
  }
} finally {
  await vite.close();
}
