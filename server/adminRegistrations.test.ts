import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { alertIdentity } from './telegram/policy.js';

const root = process.cwd();
const sql = readFileSync(resolve(root, 'supabase/admin_registrations_and_page_views.sql'), 'utf8');
const lib = readFileSync(resolve(root, 'src/lib/sitePageViews.ts'), 'utf8');
const visits = readFileSync(resolve(root, 'src/components/AdminVisits.tsx'), 'utf8');
const recorder = readFileSync(resolve(root, 'src/components/SitePageViewRecorder.tsx'), 'utf8');
const lower = sql.toLowerCase();

const PATHS = [
  '/',
  '/naira-to-rmb',
  '/air-freight-china-to-nigeria',
  '/sea-freight-china-to-nigeria',
  '/importer-guide',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/home',
  '/profile',
  '/support',
  '/exchange',
  '/air',
  '/sea',
];

function sliceBetween(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  const to = end ? source.indexOf(end, from + start.length) : source.length;
  if (from < 0 || to < 0) throw new Error(`missing section ${start}`);
  return source.slice(from, to);
}

describe('registration alerts', () => {
  it('keeps registration keys distinct from exchange keys', () => {
    expect(alertIdentity('registration', 'KM-A2B3')).toEqual({
      dedupeKey: 'registration:KM-A2B3',
      recordKey: 'KM-A2B3',
    });
    expect(alertIdentity('exchange_request', 'KM-A2B3')?.dedupeKey).toBe('exchange:KM-A2B3');
    expect(alertIdentity('registration', 'bad id')).toBeNull();
    expect(alertIdentity('support_request', '11111111-1111-4111-8111-111111111111')?.dedupeKey).toBe(
      'support:11111111-1111-4111-8111-111111111111',
    );
    expect(alertIdentity('logistics_request', '11111111-1111-4111-8111-111111111111')?.dedupeKey).toBe(
      'logistics:11111111-1111-4111-8111-111111111111',
    );
  });

  it('queues one private registration alert on insert and leaves the older alert kinds in place', () => {
    const enqueue = sliceBetween(
      sql,
      'create or replace function public.telegram_enqueue_registration()',
      'grant execute on function public.telegram_enqueue_registration()',
    );
    expect(lower).toContain("kind in ('exchange_request', 'logistics_request', 'support_request', 'registration')");
    expect(sql).toContain('after insert on public.profiles');
    expect(sql).toContain('before insert on public.profiles');
    expect(sql).not.toMatch(/after\s+(insert\s+or\s+update|update)\s+on\s+public\.profiles/i);
    expect(enqueue).toContain('email_confirmed_at');
    expect(enqueue).toContain('telegram_notify_dispatcher');
    expect(enqueue).toContain('on conflict (dedupe_key) do nothing');
    expect(enqueue).toContain('exception when others then');
    expect(enqueue).not.toContain('new.email');
    expect(enqueue).not.toContain('new.phone');
    expect(enqueue).not.toContain('new.full_name');
    expect(lower).not.toContain('phone');
    expect(lower).not.toContain('full_name');
    expect(lower).not.toContain('getupdates');
    expect(lower).not.toContain('bot_token');
    expect(lower).not.toContain('api.telegram.org');
    expect(lower).not.toContain('drop table if exists public.profiles');
    expect(lower).not.toContain('drop table if exists public.telegram_alert_outbox');
    expect(lower).not.toContain('drop trigger if exists telegram_exchange_request_ai');
    expect(lower).not.toContain('create or replace function public.telegram_notify_dispatcher');
    expect(lower).not.toContain('create or replace function public.telegram_enqueue_exchange');
    expect(sql).toContain("role = 'admin'");
  });
});

describe('page open counts', () => {
  it('stores a page and a day, with the same pages the browser is allowed to count', () => {
    const record = sliceBetween(sql, 'create or replace function public.record_site_page_view', '');
    expect(sql).toContain('primary key (view_day, page_path)');
    expect(sql).toContain('force row level security');
    expect(sql).toContain('revoke all on table public.site_page_day_counts from public, anon, authenticated');
    expect(record).toContain("when '/dashboard' then '/exchange'");
    expect(record).toContain("when '/air-freight' then '/air'");
    expect(record).toContain("when '/sea-freight' then '/sea'");
    expect(record).toContain("when '/auth/confirm' then '/reset-password'");
    expect(lib).toContain("'/dashboard': '/exchange'");
    expect(lib).toContain("'/auth/confirm': '/reset-password'");
    for (const path of PATHS) {
      expect(sql).toContain(`'${path}'`);
      expect(lib).toContain(`'${path}'`);
    }
    expect(record.toLowerCase()).not.toContain('telegram');
    expect(record.toLowerCase()).not.toContain('user_id');
    expect(record.toLowerCase()).not.toContain('email');
    expect(record.toLowerCase()).not.toContain('phone');
    expect(lower).not.toContain('user_agent');
    expect(lower).not.toContain('session_id');
    expect(lower).not.toContain('client_ip');
    expect(lower).not.toContain('cron');
    expect(visits.toLowerCase()).not.toContain('telegramadmin');
    expect(visits).not.toContain('record_site_page_view');
    expect(recorder).not.toContain('telegram');
    expect(recorder).not.toContain('location.search');
  });
});
