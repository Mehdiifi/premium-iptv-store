-- Schéma de production (PostgreSQL / Supabase). Idempotent : rejoué à chaque démarrage.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key,
  email text not null unique,
  password_hash text not null,
  full_name text not null,
  whatsapp text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  token_hash text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_fr text not null, name_ar text not null, name_en text not null,
  months int not null check (months > 0),
  price_centimes int not null check (price_centimes >= 0),
  devices int not null default 1,
  features jsonb not null default '{}'::jsonb,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  user_id uuid references public.users(id) on delete set null,
  plan_id uuid not null references public.plans(id),
  plan_snapshot jsonb not null,
  customer_name text not null,
  customer_email text not null,
  customer_whatsapp text not null,
  subtotal_centimes int not null,
  discount_centimes int not null default 0,
  total_centimes int not null,
  promo_code text,
  payment_method text not null check (payment_method in ('bank_transfer','cash_on_delivery','gateway')),
  status text not null default 'pending' check (status in ('pending','paid','activated','expired','cancelled')),
  payment_reference text,
  admin_note text,
  guest_token text,
  renew_of_order_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  activated_at timestamptz
);
create index if not exists idx_orders_user on public.orders(user_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created on public.orders(created_at desc);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  customer_email text not null,
  order_id text not null,
  plan_id uuid not null references public.plans(id),
  status text not null default 'active' check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  devices int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists idx_subs_user on public.subscriptions(user_id);
create index if not exists idx_subs_email on public.subscriptions(lower(customer_email));

create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type text not null check (type in ('percent','fixed')),
  value int not null check (value > 0),
  min_total_centimes int not null default 0,
  max_uses int not null default 0,
  uses int not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  order_id text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);

-- Row Level Security : activée partout. Aucune politique n'est créée pour les
-- rôles exposés par l'API publique (anon / authenticated) : la base n'est donc
-- pas lisible depuis le navigateur avec la clé publique. L'application se
-- connecte avec le rôle propriétaire et applique elle-même la portée par
-- client (chaque requête est filtrée par user_id / e-mail, vérifié côté serveur).
alter table public.users         enable row level security;
alter table public.sessions      enable row level security;
alter table public.plans         enable row level security;
alter table public.orders        enable row level security;
alter table public.subscriptions enable row level security;
alter table public.promos        enable row level security;
alter table public.settings      enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log     enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'revoke all on all sequences in schema public from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
    execute 'revoke all on all sequences in schema public from authenticated';
  end if;
end $$;
