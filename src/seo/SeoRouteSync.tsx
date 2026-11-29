import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  APP_SHELL_DESCRIPTION,
  APP_SHELL_TITLE,
  canonicalUrl,
  pageForPath,
} from './publicSite';

function upsertMeta(name: string, content: string) {
  let element = document.head.querySelector(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('name', name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(href: string | null) {
  const existing = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.createElement('link');
  link.setAttribute('rel', 'canonical');
  link.setAttribute('href', href);
  if (!existing) document.head.appendChild(link);
}

/**
 * Keeps the document head aligned after a client-side navigation.
 * Prerendered HTML already contains the public tags for the first response.
 * App routes share the homepage file on the server, so once JavaScript runs
 * they drop the homepage canonical and ask not to be indexed.
 */
export default function SeoRouteSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = pageForPath(pathname);
    if (page) {
      document.title = page.title;
      upsertMeta('description', page.description);
      upsertMeta('robots', 'index, follow');
      setCanonical(canonicalUrl(page.path));
      return;
    }
    document.title = APP_SHELL_TITLE;
    upsertMeta('description', APP_SHELL_DESCRIPTION);
    upsertMeta('robots', 'noindex, follow');
    setCanonical(null);
  }, [pathname]);

  return null;
}
