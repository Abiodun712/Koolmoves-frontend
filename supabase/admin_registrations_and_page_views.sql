-- Admin registrations list, private registration alert, and aggregate page opens.
-- Apply once, by hand, in the SQL editor for project qslfgnrivaacfwsojjhh.
-- Apply it only after the app revision that understands a registration alert
-- is already deployed. Do not run this from the app, a deploy, or CI.
-- Do not re-run supabase/telegram.sql or any earlier SQL file.
--
-- This file does not read or write a bot token, a chat id, or a channel id.
-- It does not call Telegram. A registration alert is one outbox row. The
-- existing dispatcher, already installed by supabase/telegram.sql, delivers
-- that row to the private admin chats. Page opens are counts only. They do
-- not write the outbox and they do not send a Telegram message.

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'admin_registrations_and_page_views.sql requires public.profiles';
  end if;
  if to_regclass('public.telegram_alert_outbox') is null then
    raise exception 'admin_registrations_and_page_views.sql requires public.telegram_alert_outbox. That table comes from supabase/telegram.sql, which must already be applied. Do not re-run telegram.sql.';
  end if;
end $$;

alter table public.profiles add column if not exists registered_at timestamptz;

comment on column public.profiles.registered_at is
  'When this profiles row was first inserted. Signup inserts the row only after email verification.';

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'created_at'
  ) then
    execute
      'update public.profiles
          set registered_at = created_at
        where registered_at is null
          and created_at is not null';
  end if;
end $$;

create index if not exists profiles_registered_at_idx
  on public.profiles (registered_at desc nulls last);

create or replace function public.profiles_stamp_registered_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.registered_at is null then
    new.registered_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_stamp_registered_at_bi on public.profiles;
create trigger profiles_stamp_registered_at_bi
  before insert on public.profiles
  for each row
  execute function public.profiles_stamp_registered_at();

grant execute on function public.profiles_stamp_registered_at() to anon, authenticated;

-- Boolean only. Security definer so the admin check can see the caller's
-- own role without depending on a profiles policy that queries profiles.
create or replace function public.profiles_role_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.profiles_role_is_admin() from public;
grant execute on function public.profiles_role_is_admin() to authenticated;

drop policy if exists profiles_admin_read_registrations on public.profiles;
create policy profiles_admin_read_registrations
  on public.profiles
  for select
  to authenticated
  using (public.profiles_role_is_admin());

alter table public.telegram_alert_outbox drop constraint if exists telegram_alert_outbox_kind_check;
alter table public.telegram_alert_outbox add constraint telegram_alert_outbox_kind_check
  check (kind in ('exchange_request', 'logistics_request', 'support_request', 'registration'));

-- Queues one private admin alert for a new profiles row. Signup inserts that
-- row only after verifyOtp. An update of an existing row does not queue
-- another alert. A failure here does not reject the profile insert.
-- The outbox stores the KM ID only. It does not copy the account fields.
create or replace function public.telegram_enqueue_registration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  confirmed timestamptz;
  km text;
begin
  begin
    km := btrim(coalesce(new.km_id, ''));
    if km !~ '^[A-Za-z0-9-]{4,40}$' then
      return new;
    end if;
    select users.email_confirmed_at
      into confirmed
      from auth.users as users
     where users.id = new.user_id;
    if confirmed is null then
      return new;
    end if;
    insert into public.telegram_alert_outbox (dedupe_key, kind, record_key, status)
    values (
      'registration:' || km,
      'registration',
      km,
      'queued'
    )
    on conflict (dedupe_key) do nothing;
  exception when others then
    null;
  end;
  begin
    perform public.telegram_notify_dispatcher();
  exception when others then
    null;
  end;
  return new;
end;
$$;

grant execute on function public.telegram_enqueue_registration() to anon, authenticated;

drop trigger if exists telegram_registration_ai on public.profiles;
create trigger telegram_registration_ai
  after insert on public.profiles
  for each row
  execute function public.telegram_enqueue_registration();

-- One row per page per UTC day. No account, address, or session is stored.
create table if not exists public.site_page_day_counts (
  view_day date not null,
  page_path text not null,
  view_count bigint not null default 0,
  primary key (view_day, page_path),
  constraint site_page_day_counts_count_check check (view_count >= 0),
  constraint site_page_day_counts_path_check check (page_path in (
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
    '/sea'
  ))
);

comment on table public.site_page_day_counts is
  'Aggregate page opens by UTC day. Not a list of people. Not sent to Telegram.';

alter table public.site_page_day_counts enable row level security;
alter table public.site_page_day_counts force row level security;

revoke all on table public.site_page_day_counts from public, anon, authenticated;
grant select on table public.site_page_day_counts to authenticated;

drop policy if exists site_page_day_counts_admin_select on public.site_page_day_counts;
create policy site_page_day_counts_admin_select
  on public.site_page_day_counts
  for select
  to authenticated
  using (public.profiles_role_is_admin());

create or replace function public.record_site_page_view(page_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text;
begin
  if page_path is null or char_length(page_path) > 80 then
    return;
  end if;
  if page_path !~ '^/[A-Za-z0-9/_-]*$' and page_path <> '/' then
    return;
  end if;
  clean := page_path;
  if char_length(clean) > 1 and right(clean, 1) = '/' then
    clean := left(clean, char_length(clean) - 1);
  end if;
  clean := case clean
    when '/dashboard' then '/exchange'
    when '/air-freight' then '/air'
    when '/sea-freight' then '/sea'
    when '/auth/confirm' then '/reset-password'
    else clean
  end;
  if clean not in (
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
    '/sea'
  ) then
    return;
  end if;
  insert into public.site_page_day_counts as counts (view_day, page_path, view_count)
  values ((timezone('utc', now()))::date, clean, 1)
  on conflict (view_day, page_path)
  do update set view_count = counts.view_count + 1;
end;
$$;

revoke all on function public.record_site_page_view(text) from public;
grant execute on function public.record_site_page_view(text) to anon, authenticated;
