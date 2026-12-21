-- =====================================================================
-- Istanbul Moda — 005 admin dashboard helpers
--   * admin_dashboard_stats()          KPIs in one round trip
--   * admin_cancel_stale_pending(days) stale pending cleanup
--   * admin_restore_backup(payload, include_orders)  atomic, upsert-only restore
-- Every function checks is_admin() itself, pins search_path, and is NOT
-- executable by anon.
-- =====================================================================

-- Restore inserts orders with their original invoice codes (RLS: admins only).
grant insert on table public.orders to authenticated;

-- ---------------------------------------------------------------------
-- KPIs
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard_stats(p_stale_days int default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'orders_total',      (select count(*) from public.orders),
    'orders_today',      (select count(*) from public.orders where created_at >= date_trunc('day', now())),
    'pending',           (select count(*) from public.orders where status = 'pending'),
    'confirmed',         (select count(*) from public.orders where status = 'confirmed'),
    'shipped',           (select count(*) from public.orders where status = 'shipped'),
    'delivered',         (select count(*) from public.orders where status = 'delivered'),
    'cancelled',         (select count(*) from public.orders where status = 'cancelled'),
    'customer_edited',   (select count(*) from public.orders where status = 'pending' and customer_edited_at is not null),
    'stale_pending',     (select count(*) from public.orders where status = 'pending'
                            and created_at < now() - make_interval(days => greatest(p_stale_days, 1))),
    'revenue_30d',       (select coalesce(sum(total_base), 0) from public.orders
                            where status in ('confirmed', 'shipped', 'delivered') and created_at >= now() - interval '30 days'),
    'revenue_total',     (select coalesce(sum(total_base), 0) from public.orders where status in ('confirmed', 'shipped', 'delivered')),
    'products_total',    (select count(*) from public.products),
    'products_active',   (select count(*) from public.products where is_active),
    'products_out',      (select count(*) from public.products where not in_stock),
    'products_untranslated', (select count(*) from public.products
                            where coalesce(btrim(name_en), '') = ''
                               or (coalesce(btrim(subtitle_ar), '') <> '' and coalesce(btrim(subtitle_en), '') = '')
                               or (coalesce(btrim(description_ar), '') <> '' and coalesce(btrim(description_en), '') = '')),
    'categories_total',  (select count(*) from public.categories)
  ) into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------------
-- Stale pending cleanup: pending orders older than N days → cancelled.
-- (Hard delete of old cancelled orders stays in admin_purge_cancelled_orders.)
-- ---------------------------------------------------------------------
create or replace function public.admin_cancel_stale_pending(p_older_than_days int default 7)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.orders
     set status = 'cancelled'
   where status = 'pending'
     and created_at < now() - make_interval(days => greatest(p_older_than_days, 1));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- Restore (payload already Zod-validated by /api/admin/backup/restore).
-- Upsert-only: rows missing from the backup are never deleted. Runs in one
-- transaction — any conflict (e.g. a slug owned by another id) rolls back all.
-- ---------------------------------------------------------------------
create or replace function public.admin_restore_backup(p jsonb, p_include_orders boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cats int := 0;
  v_prods int := 0;
  v_orders int := 0;
  v_settings int := 0;
  v_max bigint;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if jsonb_typeof(p -> 'categories') = 'array' then
    insert into public.categories as c (id, name_ar, name_en, slug, image_url, default_size_guide, sort_order, is_active, created_at)
    select r.id, r.name_ar, r.name_en, r.slug, r.image_url, r.default_size_guide,
           coalesce(r.sort_order, 0), coalesce(r.is_active, true), coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.categories, p -> 'categories') r
    on conflict (id) do update set
      name_ar = excluded.name_ar, name_en = excluded.name_en, slug = excluded.slug,
      image_url = excluded.image_url, default_size_guide = excluded.default_size_guide,
      sort_order = excluded.sort_order, is_active = excluded.is_active;
    get diagnostics v_cats = row_count;
  end if;

  if jsonb_typeof(p -> 'products') = 'array' then
    insert into public.products as t (
      id, category_id, sku, name_ar, name_en, slug, subtitle_ar, subtitle_en, description_ar, description_en,
      base_price, compare_at_price, images, colors, sizes, specs, size_guide,
      in_stock, is_featured, is_active, sort_order, created_at)
    select r.id, r.category_id, r.sku, r.name_ar, r.name_en, r.slug, r.subtitle_ar, r.subtitle_en, r.description_ar, r.description_en,
           r.base_price, r.compare_at_price, coalesce(r.images, '{}'), coalesce(r.colors, '[]'), coalesce(r.sizes, '[]'),
           coalesce(r.specs, '{}'), r.size_guide,
           coalesce(r.in_stock, true), coalesce(r.is_featured, false), coalesce(r.is_active, true),
           coalesce(r.sort_order, 0), coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.products, p -> 'products') r
    on conflict (id) do update set
      category_id = excluded.category_id, sku = excluded.sku, name_ar = excluded.name_ar, name_en = excluded.name_en,
      slug = excluded.slug, subtitle_ar = excluded.subtitle_ar, subtitle_en = excluded.subtitle_en,
      description_ar = excluded.description_ar, description_en = excluded.description_en,
      base_price = excluded.base_price, compare_at_price = excluded.compare_at_price, images = excluded.images,
      colors = excluded.colors, sizes = excluded.sizes, specs = excluded.specs, size_guide = excluded.size_guide,
      in_stock = excluded.in_stock, is_featured = excluded.is_featured, is_active = excluded.is_active,
      sort_order = excluded.sort_order;
    get diagnostics v_prods = row_count;
  end if;

  if jsonb_typeof(p -> 'store_settings') = 'object' then
    update public.store_settings s set
      store_name_ar = coalesce(r.store_name_ar, s.store_name_ar), store_name_en = r.store_name_en,
      tagline_ar = coalesce(r.tagline_ar, s.tagline_ar), tagline_en = r.tagline_en,
      announcement_ar = r.announcement_ar, announcement_en = r.announcement_en,
      hero_badge_ar = r.hero_badge_ar, hero_badge_en = r.hero_badge_en,
      hero_title_ar = coalesce(r.hero_title_ar, s.hero_title_ar), hero_title_en = r.hero_title_en,
      logo_url = coalesce(r.logo_url, s.logo_url), hero_image_url = r.hero_image_url,
      whatsapp_number = r.whatsapp_number,
      primary_currency = coalesce(r.primary_currency, s.primary_currency), secondary_currency = r.secondary_currency,
      enable_dual_currency = coalesce(r.enable_dual_currency, s.enable_dual_currency),
      exchange_rate = coalesce(r.exchange_rate, s.exchange_rate),
      default_currency = coalesce(r.default_currency, s.default_currency),
      instagram_url = r.instagram_url, facebook_url = r.facebook_url
    from jsonb_populate_record(null::public.store_settings, p -> 'store_settings') r
    where s.id = 1;
    get diagnostics v_settings = row_count;
  end if;

  if p_include_orders and jsonb_typeof(p -> 'orders') = 'array' then
    insert into public.orders as o (
      id, invoice_code, edit_token, customer_name, city, address, notes, locale, items,
      primary_currency, display_currency, exchange_rate_snapshot, total_base, total_secondary,
      status, customer_edited_at, created_at)
    select r.id, r.invoice_code, r.edit_token, r.customer_name, r.city, r.address, r.notes, coalesce(r.locale, 'ar'), r.items,
           r.primary_currency, r.display_currency, r.exchange_rate_snapshot, r.total_base, r.total_secondary,
           coalesce(r.status, 'pending'), r.customer_edited_at, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.orders, p -> 'orders') r
    on conflict (id) do update set
      invoice_code = excluded.invoice_code, edit_token = excluded.edit_token, customer_name = excluded.customer_name,
      city = excluded.city, address = excluded.address, notes = excluded.notes, locale = excluded.locale,
      items = excluded.items, primary_currency = excluded.primary_currency, display_currency = excluded.display_currency,
      exchange_rate_snapshot = excluded.exchange_rate_snapshot, total_base = excluded.total_base,
      total_secondary = excluded.total_secondary, status = excluded.status, customer_edited_at = excluded.customer_edited_at;
    get diagnostics v_orders = row_count;

    -- keep IST-XXXX numbering ahead of every restored invoice
    select max(substring(invoice_code from 5)::bigint) into v_max
      from public.orders where invoice_code ~ '^IST-[0-9]+$';
    if v_max is not null and v_max >= 1001 then
      perform setval('public.istanbul_invoice_seq', greatest(v_max, (select last_value from public.istanbul_invoice_seq)));
    end if;
  end if;

  return jsonb_build_object('categories', v_cats, 'products', v_prods, 'store_settings', v_settings, 'orders', v_orders);
end;
$$;

revoke execute on function
  public.admin_dashboard_stats(int),
  public.admin_cancel_stale_pending(int),
  public.admin_restore_backup(jsonb, boolean)
from public, anon;

grant execute on function
  public.admin_dashboard_stats(int),
  public.admin_cancel_stale_pending(int),
  public.admin_restore_backup(jsonb, boolean)
to authenticated;   -- each checks is_admin() inside
