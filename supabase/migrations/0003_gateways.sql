-- ============================================================================
-- Kiro Hub — 0003 gateways
-- One row per deployed kiro-gateway. Tracks the provider service id, mode,
-- and last-known status. NEVER stores the Kiro/AWS credential or PROXY_API_KEY
-- (those live only on the user's provider). Owner-scoped via RLS.
-- ============================================================================

create table if not exists public.gateways (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  cloud_account_id  uuid not null references public.cloud_accounts (id) on delete cascade,
  -- Display name shown in the dashboard and provider.
  name              text not null,
  -- Which proxy/credential mode was used (for display + re-deploy hints).
  mode              text not null check (mode in (
    'ide_refresh_token', 'ide_json_file', 'cli_sqlite_db', 'aws_sso_cache'
  )),
  provider          text not null check (provider in ('render', 'fly', 'railway')),
  -- Provider-native service id (e.g. Render "srv-...").
  service_id        text not null,
  -- Public gateway URL once known (e.g. https://xxx.onrender.com).
  url               text,
  -- Last-known normalized status (creating|live|sleeping|suspended|failed|unknown).
  status            text not null default 'creating',
  -- Last observed free-tier usage fraction (0..1) for near-cap detection.
  usage_fraction    double precision,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists gateways_user_idx on public.gateways (user_id);
create index if not exists gateways_account_idx
  on public.gateways (cloud_account_id);

alter table public.gateways enable row level security;

drop policy if exists "gateways_select_own" on public.gateways;
create policy "gateways_select_own"
  on public.gateways for select using (auth.uid() = user_id);

drop policy if exists "gateways_insert_own" on public.gateways;
create policy "gateways_insert_own"
  on public.gateways for insert with check (auth.uid() = user_id);

drop policy if exists "gateways_update_own" on public.gateways;
create policy "gateways_update_own"
  on public.gateways for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "gateways_delete_own" on public.gateways;
create policy "gateways_delete_own"
  on public.gateways for delete using (auth.uid() = user_id);

drop trigger if exists gateways_set_updated_at on public.gateways;
create trigger gateways_set_updated_at
  before update on public.gateways
  for each row execute function public.set_updated_at();
