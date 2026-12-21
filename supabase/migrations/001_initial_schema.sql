-- =====================================================================
-- Istanbul Moda — 001 initial schema
-- Tables, normalized bilingual search (pg_trgm), indexes, invoice sequence,
-- explicit GRANTs + strict RLS, and the `store-media` Storage bucket.
-- Safe to re-run (idempotent where possible).
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- MUST stay 100% identical to normalizeSearch() in src/lib/search.ts:
--   lowercase → strip diacritics U+064B–U+0652 + tatweel U+0640
--   → أ/إ/آ→ا, ة→ه, ى→ي → collapse whitespace → trim
create or replace function public.normalize_search(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      translate(
        regexp_replace(lower(coalesce(input, '')), '[\u064B-\u0652\u0640]', '', 'g'),
        'أإآةى',
        'اااهي'
      ),
      '\s+', ' ', 'g'
    )
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text,
  slug text not null unique,
  image_url text,
  default_size_guide jsonb,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  sku text unique,
  name_ar text not null,
  name_en text,
  slug text not null unique,
  subtitle_ar text,
  subtitle_en text,
  description_ar text,
  description_en text,
  base_price numeric(12, 2) not null check (base_price >= 0),
  compare_at_price numeric(12, 2) check (compare_at_price is null or compare_at_price >= 0),
  images text[] not null default '{}',
  colors jsonb not null default '[]'::jsonb check (jsonb_typeof(colors) = 'array'),
  sizes jsonb not null default '[]'::jsonb check (jsonb_typeof(sizes) = 'array'),
  specs jsonb not null default '{}'::jsonb check (jsonb_typeof(specs) = 'object'),
  size_guide jsonb,
  search_text text not null default '',
  in_stock boolean not null default true,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.istanbul_invoice_seq start with 1001 minvalue 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_code text not null unique default ('IST-' || nextval('public.istanbul_invoice_seq')),
  edit_token uuid not null default gen_random_uuid(),
  customer_name text not null,
  city text not null,
  address text not null,
  notes text,
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  primary_currency text not null,
  display_currency text not null,
  exchange_rate_snapshot numeric(14, 4) not null,
  total_base numeric(12, 2) not null,
  total_secondary numeric(16, 2),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  customer_edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id int primary key default 1 check (id = 1),
  store_name_ar text not null,
  store_name_en text,
  tagline_ar text not null default '',
  tagline_en text,
  announcement_ar text,
  announcement_en text,
  hero_badge_ar text,
  hero_badge_en text,
  hero_title_ar text not null default '',
  hero_title_en text,
  logo_url text not null default '/brand/logo.webp',
  hero_image_url text,
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{8,15}$'),
  primary_currency text not null default 'USD' check (primary_currency in ('USD', 'SYP', 'TRY')),
  secondary_currency text check (secondary_currency is null or secondary_currency in ('USD', 'SYP', 'TRY')),
  enable_dual_currency boolean not null default false,
  exchange_rate numeric(14, 4) not null default 1 check (exchange_rate > 0),
  default_currency text not null default 'USD' check (default_currency in ('USD', 'SYP', 'TRY')),
  instagram_url text,
  facebook_url text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

create or replace function public.products_search_text()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_text := public.normalize_search(
    concat_ws(' ', new.name_ar, new.name_en, new.subtitle_ar, new.subtitle_en, new.sku)
  );
  return new;
end;
$$;

drop trigger if exists trg_products_search_text on public.products;
create trigger trg_products_search_text
  before insert or update of name_ar, name_en, subtitle_ar, subtitle_en, sku on public.products
  for each row execute function public.products_search_text();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------

create index if not exists products_search_trgm on public.products using gin (search_text extensions.gin_trgm_ops);
create index if not exists products_category_active_sort on public.products (category_id, is_active, sort_order);
create index if not exists products_active_created on public.products (is_active, created_at desc);
create index if not exists products_sizes_gin on public.products using gin (sizes jsonb_path_ops);
create index if not exists orders_status_created on public.orders (status, created_at desc);

-- ---------------------------------------------------------------------
-- Admin check
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------
-- GRANTs (explicit; Supabase's default privileges are revoked first)
-- ---------------------------------------------------------------------

revoke all on table public.admin_users, public.categories, public.products, public.orders, public.store_settings
  from anon, authenticated;
revoke all on sequence public.istanbul_invoice_seq from anon, authenticated;

grant select on table public.categories, public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on table public.categories, public.products to authenticated;   -- RLS: admins only
grant update on table public.store_settings to authenticated;                                  -- RLS: admins only
grant select, update, delete on table public.orders to authenticated;                          -- RLS: admins only
grant select on table public.admin_users to authenticated;                                     -- RLS: own row only

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------

alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.store_settings enable row level security;

drop policy if exists admin_users_self on public.admin_users;
create policy admin_users_self on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

-- anon cannot execute is_admin(), so anon and authenticated get separate read policies
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories
  for select to anon using (is_active);

drop policy if exists categories_auth_read on public.categories;
create policy categories_auth_read on public.categories
  for select to authenticated using (is_active or (select public.is_admin()));

drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- anon cannot execute is_admin(), so anon and authenticated get separate read policies
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
  for select to anon using (is_active);

drop policy if exists products_auth_read on public.products;
create policy products_auth_read on public.products
  for select to authenticated using (is_active or (select public.is_admin()));

drop policy if exists products_admin_write on public.products;
create policy products_admin_write on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists store_settings_public_read on public.store_settings;
create policy store_settings_public_read on public.store_settings
  for select to anon, authenticated using (true);

drop policy if exists store_settings_admin_update on public.store_settings;
create policy store_settings_admin_update on public.store_settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Orders: no anon access at all. Shoppers go through the security-definer RPCs in 002.
drop policy if exists orders_admin_all on public.orders;
create policy orders_admin_all on public.orders
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- Storage: public `store-media` bucket (webp + jpeg only, 5 MB)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-media', 'store-media', true, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists store_media_admin_insert on storage.objects;
create policy store_media_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'store-media' and (select public.is_admin()));

drop policy if exists store_media_admin_update on storage.objects;
create policy store_media_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'store-media' and (select public.is_admin()));

drop policy if exists store_media_admin_delete on storage.objects;
create policy store_media_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'store-media' and (select public.is_admin()));
