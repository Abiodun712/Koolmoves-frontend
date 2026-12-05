import { PAGE_VIEW_PATHS, pageViewLabel } from './sitePageViews';

const COUNTED_PATHS = new Set<string>(PAGE_VIEW_PATHS);

export type PageCount = {
  path: string;
  label: string;
  count: number;
};

export type DayGroup = {
  day: string;
  total: number;
  pages: PageCount[];
};

function dayKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : null;
}

function countOf(value: unknown): number {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

export function formatVisitDay(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return day;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const formatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return `${formatted} UTC`;
}

export function groupPageViews(rows: unknown[]): DayGroup[] {
  const byDay = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const day = dayKey(Reflect.get(row, 'view_day'));
    const path = Reflect.get(row, 'page_path');
    if (!day || typeof path !== 'string' || !COUNTED_PATHS.has(path)) continue;
    const count = countOf(Reflect.get(row, 'view_count'));
    if (count === 0) continue;
    const pages = byDay.get(day) ?? new Map<string, number>();
    pages.set(path, (pages.get(path) ?? 0) + count);
    byDay.set(day, pages);
  }
  return [...byDay.entries()]
    .sort((left, right) => (left[0] < right[0] ? 1 : -1))
    .map(([day, pages]) => {
      const listed = [...pages.entries()]
        .map(([path, count]) => ({ path, label: pageViewLabel(path), count }))
        .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
      const total = listed.reduce((sum, page) => sum + page.count, 0);
      return { day, total, pages: listed };
    });
}
