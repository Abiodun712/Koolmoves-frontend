import type { ReactNode } from 'react';
import { Route } from 'react-router-dom';
import AirFreightMarketingPage from '../pages/AirFreightMarketingPage';
import ImporterGuidePage from '../pages/ImporterGuidePage';
import LandingPage from '../pages/LandingPage';
import NairaToRmbPage from '../pages/NairaToRmbPage';
import SeaFreightMarketingPage from '../pages/SeaFreightMarketingPage';
import { PUBLIC_PAGES, type PublicPath } from './publicSite';

const PAGE_ELEMENTS: Record<PublicPath, ReactNode> = {
  '/': <LandingPage />,
  '/naira-to-rmb': <NairaToRmbPage />,
  '/air-freight-china-to-nigeria': <AirFreightMarketingPage />,
  '/sea-freight-china-to-nigeria': <SeaFreightMarketingPage />,
  '/importer-guide': <ImporterGuidePage />,
};

/** Route elements for <Routes>. A wrapper component is not flattened by React Router. */
export function publicMarketingRoutes() {
  return PUBLIC_PAGES.map((page) => (
    <Route key={page.path} path={page.path} element={PAGE_ELEMENTS[page.path]} />
  ));
}
