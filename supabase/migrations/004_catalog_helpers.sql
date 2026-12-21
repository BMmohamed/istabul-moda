-- =====================================================================
-- Istanbul Moda — 004 catalog helpers
-- =====================================================================

-- Distinct in-stock size labels across active products (feeds the storefront size filter
-- without loading every product row into the app).
create or replace function public.list_size_options()
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(distinct s ->> 'label_ar'), '{}')
  from public.products p
  cross join lateral jsonb_array_elements(p.sizes) s
  where p.is_active and coalesce((s ->> 'in_stock')::boolean, true);
$$;

revoke execute on function public.list_size_options() from public;
grant execute on function public.list_size_options() to anon, authenticated;
