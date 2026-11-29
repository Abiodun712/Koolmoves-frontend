import { renderToString } from 'react-dom/server';
import { MemoryRouter, Routes } from 'react-router-dom';
import { publicMarketingRoutes } from './PublicMarketingRoutes';
import { pageForPath } from './publicSite';

/** Render one public page to HTML without running browser effects or loading the signed-in app. */
export function renderPublicPage(url: string): string {
  const page = pageForPath(url);
  if (!page) throw new Error(`Not a public marketing page: ${url}`);
  return renderToString(
    <MemoryRouter initialEntries={[page.path]}>
      <Routes>{publicMarketingRoutes()}</Routes>
    </MemoryRouter>,
  );
}
