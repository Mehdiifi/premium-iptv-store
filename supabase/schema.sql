-- ============================================================================
-- Premium IPTV — schéma de production Supabase (PostgreSQL) + Row Level Security
-- ----------------------------------------------------------------------------
-- Ce fichier est le chemin de déploiement. La version locale de démonstration
-- tourne sur SQLite avec les mêmes tables et les mêmes règles d'accès, mais
-- appliquées côté serveur (voir server/routes/*.js).
--
-- À exécuter dans Supabase > SQL Editor, puis :
--   1. créer l'admin : insert into public.profiles (id, email, full_name, role)
--      values ('<uuid auth.users>', '<email>', '<nom>', 'admin');
--   2. renseigner les paramètres (table app_settings) : numéro WhatsApp, RIB, etc.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  whatsapp text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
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
  user_id uuid references public.profiles(id) on delete set null,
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

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  customer_email text not null,
  order_id text not null references public.orders(id),
  plan_id uuid not null references public.plans(id),
  status text not null default 'active' check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  devices int not null default 1,
  created_at timestamptz not null default now()
);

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

create table if not exists public.app_settings (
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

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- Crée le profil applicatif à l'inscription (Supabase Auth -> profiles).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, whatsapp)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'whatsapp'
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.plans         enable row level security;
alter table public.orders        enable row level security;
alter table public.subscriptions enable row level security;
alter table public.promos        enable row level security;
alter table public.app_settings  enable row level security;
alter table public.notifications enable row level security;

-- Profils : chacun voit et modifie le sien ; l'admin voit tout. Le rôle n'est
-- modifiable par personne depuis le client (aucune policy d'update sur role).
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Forfaits : lecture publique des forfaits actifs, écriture admin uniquement.
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans for select
  using (is_active or public.is_admin());

drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write on public.plans for all
  using (public.is_admin()) with check (public.is_admin());

-- Commandes : un client ne voit que ses propres commandes. Aucune policy
-- d'update/delete pour les clients : les statuts ne changent que côté serveur
-- (service_role ou fonction security definer ci-dessous).
drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders for select
  using (user_id = auth.uid() or lower(customer_email) = lower(auth.jwt()->>'email') or public.is_admin());

drop policy if exists orders_insert_own on public.orders;
create policy orders_insert_own on public.orders for insert
  with check (
    status = 'pending'
    and (user_id = auth.uid() or user_id is null)
  );

-- Abonnements : lecture de ses propres abonnements uniquement.
drop policy if exists subscriptions_select_own on public.subscriptions;
create policy subscriptions_select_own on public.subscriptions for select
  using (user_id = auth.uid() or lower(customer_email) = lower(auth.jwt()->>'email') or public.is_admin());

-- Codes promo : jamais lisibles par les clients (validation via RPC serveur).
drop policy if exists promos_admin_only on public.promos;
create policy promos_admin_only on public.promos for all
  using (public.is_admin()) with check (public.is_admin());

-- Paramètres : lecture publique (nom du site, WhatsApp, coordonnées bancaires),
-- écriture admin.
drop policy if exists settings_select on public.app_settings;
create policy settings_select on public.app_settings for select using (true);
drop policy if exists settings_admin_write on public.app_settings;
create policy settings_admin_write on public.app_settings for all
  using (public.is_admin()) with check (public.is_admin());

-- Notifications : admin uniquement.
drop policy if exists notifications_admin on public.notifications;
create policy notifications_admin on public.notifications for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Vérification serveur d'un paiement (appelée par une Edge Function avec la
-- clé service_role, jamais depuis le navigateur).
-- ---------------------------------------------------------------------------
create or replace function public.confirm_payment(p_order_id text, p_reference text)
returns public.orders language plpgsql security definer set search_path = public as $$
declare v_order public.orders;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_reference is null or length(trim(p_reference)) < 3 then raise exception 'payment_reference_required'; end if;

  update public.orders set status = 'paid', payment_reference = trim(p_reference),
         paid_at = now(), updated_at = now()
   where id = p_order_id and status = 'pending'
   returning * into v_order;

  if v_order.id is null then raise exception 'invalid_transition'; end if;
  insert into public.notifications (type, order_id, message)
    values ('order_paid', v_order.id, 'Paiement confirmé pour ' || v_order.id);
  return v_order;
end;
$$;

create or replace function public.activate_order(p_order_id text)
returns public.orders language plpgsql security definer set search_path = public as $$
declare v_order public.orders; v_months int; v_devices int;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  update public.orders set status = 'activated', activated_at = now(), updated_at = now()
   where id = p_order_id and status = 'paid'
   returning * into v_order;

  if v_order.id is null then raise exception 'invalid_transition'; end if;

  v_months := coalesce((v_order.plan_snapshot->>'months')::int, 1);
  v_devices := coalesce((v_order.plan_snapshot->>'devices')::int, 1);

  insert into public.subscriptions (user_id, customer_email, order_id, plan_id, status, starts_at, ends_at, devices)
  values (v_order.user_id, lower(v_order.customer_email), v_order.id, v_order.plan_id, 'active', now(),
          now() + (v_months || ' months')::interval, v_devices);

  return v_order;
end;
$$;

revoke all on function public.confirm_payment(text, text) from anon, authenticated;
revoke all on function public.activate_order(text) from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Index
-- ---------------------------------------------------------------------------
create index if not exists idx_orders_user on public.orders(user_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_subs_user on public.subscriptions(user_id);
create index if not exists idx_subs_email on public.subscriptions(lower(customer_email));
