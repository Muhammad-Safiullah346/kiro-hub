-- ============================================================================
-- Kiro Hub — 0002 cloud accounts
-- Stores each user's connected cloud-provider account. The provider API token
-- is stored ENCRYPTED (AES-256-GCM) by the application before insert — the DB
-- never sees plaintext. Owner-scoped via RLS.
--
-- NOTE: the Kiro/AWS credential is NEVER stored here (pass-through only).
-- ============================================================================

create table if not exists public.cloud_accounts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  provider          text not null check (provider in ('render', 'fly', 'railway')),
  -- App-encrypted provider API token (format: v1.<iv>.<tag>.<ciphertext>).
  encrypted_token   text not null,
  -- Non-sensitive label for display (e.g. Render owner name/email).
  account_label     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists cloud_accounts_user_idx
  on public.cloud_accounts (user_id);

alter table public.cloud_accounts enable row level security;

-- Owner-only CRUD.
drop policy if exists "cloud_accounts_select_own" on public.cloud_accounts;
create policy "cloud_accounts_select_own"
  on public.cloud_accounts for select
  using (auth.uid() = user_id);

drop policy if exists "cloud_accounts_insert_own" on public.cloud_accounts;
create policy "cloud_accounts_insert_own"
  on public.cloud_accounts for insert
  with check (auth.uid() = user_id);

drop policy if exists "cloud_accounts_update_own" on public.cloud_accounts;
create policy "cloud_accounts_update_own"
  on public.cloud_accounts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "cloud_accounts_delete_own" on public.cloud_accounts;
create policy "cloud_accounts_delete_own"
  on public.cloud_accounts for delete
  using (auth.uid() = user_id);

-- keep updated_at fresh (set_updated_at() defined in 0001)
drop trigger if exists cloud_accounts_set_updated_at on public.cloud_accounts;
create trigger cloud_accounts_set_updated_at
  before update on public.cloud_accounts
  for each row execute function public.set_updated_at();
