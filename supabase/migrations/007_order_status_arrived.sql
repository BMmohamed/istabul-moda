-- =====================================================================
-- Istanbul Moda — 007 order status «arrived» (reached the customer's city)
-- Flow: pending → confirmed → shipped (handed to the carrier) → arrived → delivered
-- =====================================================================

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'shipped', 'arrived', 'delivered', 'cancelled'));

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
    'arrived',           (select count(*) from public.orders where status = 'arrived'),
    'delivered',         (select count(*) from public.orders where status = 'delivered'),
    'cancelled',         (select count(*) from public.orders where status = 'cancelled'),
    'customer_edited',   (select count(*) from public.orders where status = 'pending' and customer_edited_at is not null),
    'stale_pending',     (select count(*) from public.orders where status = 'pending'
                            and created_at < now() - make_interval(days => greatest(p_stale_days, 1))),
    'revenue_30d',       (select coalesce(sum(total_base), 0) from public.orders
                            where status in ('confirmed', 'shipped', 'arrived', 'delivered') and created_at >= now() - interval '30 days'),
    'revenue_total',     (select coalesce(sum(total_base), 0) from public.orders where status in ('confirmed', 'shipped', 'arrived', 'delivered')),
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
