import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { recordSitePageView } from '../lib/sitePageViews';

/** Counts the page that was opened. The address search is not read or stored. */
export function SitePageViewRecorder() {
  const location = useLocation();
  useEffect(() => {
    void recordSitePageView(location.pathname);
  }, [location.pathname]);
  return null;
}
