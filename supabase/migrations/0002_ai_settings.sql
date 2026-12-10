-- Plans and per-user AI settings (bring your own key + model choice).

create table subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  updated_at timestamptz not null default now()
);
alter table subscriptions enable row level security;
-- Read-only for users: plans are written only with the service role (Stripe webhook later),
-- so nobody can upgrade themselves.
create policy read_own on subscriptions for select to authenticated using (user_id = auth.uid());

create table ai_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  provider text not null default 'anthropic', -- validated by the app (src/lib/ai/config.ts)
  model text not null default 'claude-opus-5-5',
  api_key_enc text,   -- AES-256-GCM ciphertext made on the server; useless without APP_ENCRYPTION_KEY
  api_key_last4 text, -- shown in the UI instead of the key
  updated_at timestamptz not null default now()
);
alter table ai_settings enable row level security;
create policy own_rows on ai_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
