import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SitePageViewRecorder } from './SitePageViewRecorder';
import { resetPageViewDedupe } from '../lib/sitePageViews';

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: { rpc },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  rpc.mockClear();
});

async function renderAt(path: string) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <MemoryRouter initialEntries={[path]}>
        <SitePageViewRecorder />
      </MemoryRouter>,
    );
  });
}

describe('SitePageViewRecorder', () => {
  beforeEach(() => {
    resetPageViewDedupe();
  });

  it('counts the opened page and does not send the query string', async () => {
    await renderAt('/naira-to-rmb?ref=person@example.com');
    expect(rpc).toHaveBeenCalledWith('record_site_page_view', { page_path: '/naira-to-rmb' });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('person@example.com');
  });

  it('does not count an admin page', async () => {
    await renderAt('/admin/registrations');
    expect(rpc).not.toHaveBeenCalled();
  });
});
