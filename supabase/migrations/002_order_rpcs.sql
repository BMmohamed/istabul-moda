-- =====================================================================
-- Istanbul Moda — 002 order RPCs
-- Every price and total is computed HERE from `products`; the client only sends
-- product ids, the Arabic color name / size label and quantities.
-- =====================================================================

-- Adaptive rounding. MUST stay identical to roundSecondary() in src/lib/currency.ts.
create or replace function public.round_secondary(p_amount numeric, p_rate numeric)
returns numeric
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v numeric := p_amount * p_rate;
begin
  if p_rate >= 5000 then return round(v / 1000) * 1000; end if;
  if p_rate >= 500 then return round(v / 100) * 100; end if;
  if v >= 100 then return round(v / 10) * 10; end if;
  return round(v);
end;
$$;

-- ---------------------------------------------------------------------
-- Internal: validate + price a list of order items.
-- Returns {ok:true, lines, total} | {ok:false, code:'validation'|'stock', unavailable:[cartKey]}
-- cartKey = product_id || '__' || color_name_ar || '__' || size_label_ar  (same as src/lib/pricing.ts)
-- ---------------------------------------------------------------------
create or replace function public._price_order_items(p_items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_prod public.products%rowtype;
  v_color jsonb;
  v_size jsonb;
  v_pid text;
  v_color_name text;
  v_size_label text;
  v_qty int;
  v_key text;
  v_unit numeric;
  v_img_idx int;
  v_seen text[] := '{}';
  v_lines jsonb := '[]'::jsonb;
  v_unavailable jsonb := '[]'::jsonb;
  v_total numeric := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    return jsonb_build_object('ok', false, 'code', 'validation');
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
       or (v_item ->> 'quantity') !~ '^[0-9]{1,2}$' then
      return jsonb_build_object('ok', false, 'code', 'validation');
    end if;

    v_pid := v_item ->> 'product_id';
    v_color_name := nullif(btrim(v_item ->> 'color_name_ar'), '');
    v_size_label := nullif(btrim(v_item ->> 'size_label_ar'), '');
    v_qty := (v_item ->> 'quantity')::int;
    v_key := coalesce(v_pid, '') || '__' || coalesce(v_color_name, '') || '__' || coalesce(v_size_label, '');

    if v_qty < 1 or v_qty > 20 or v_key = any (v_seen) then
      return jsonb_build_object('ok', false, 'code', 'validation');
    end if;
    v_seen := v_seen || v_key;

    v_prod := null;
    if v_pid ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select * into v_prod from public.products p where p.id = v_pid::uuid and p.is_active;
    end if;

    if v_prod.id is null or not v_prod.in_stock then
      v_unavailable := v_unavailable || to_jsonb(v_key);
      continue;
    end if;

    -- color
    v_color := null;
    if jsonb_array_length(v_prod.colors) = 0 then
      if v_color_name is not null then
        v_unavailable := v_unavailable || to_jsonb(v_key);
        continue;
      end if;
    else
      select e.value into v_color from jsonb_array_elements(v_prod.colors) as e(value) where e.value ->> 'name_ar' = v_color_name limit 1;
      if v_color is null or not coalesce((v_color ->> 'in_stock')::boolean, true) then
        v_unavailable := v_unavailable || to_jsonb(v_key);
        continue;
      end if;
    end if;

    -- size
    v_size := null;
    if jsonb_array_length(v_prod.sizes) = 0 then
      if v_size_label is not null then
        v_unavailable := v_unavailable || to_jsonb(v_key);
        continue;
      end if;
    else
      select e.value into v_size from jsonb_array_elements(v_prod.sizes) as e(value) where e.value ->> 'label_ar' = v_size_label limit 1;
      if v_size is null or not coalesce((v_size ->> 'in_stock')::boolean, true) then
        v_unavailable := v_unavailable || to_jsonb(v_key);
        continue;
      end if;
    end if;

    v_unit := coalesce((v_size ->> 'price_usd')::numeric, v_prod.base_price);
    v_img_idx := coalesce((v_color ->> 'image_index')::int, 0);
    v_total := v_total + v_unit * v_qty;

    v_lines := v_lines || jsonb_build_object(
      'product_id', v_prod.id,
      'slug', v_prod.slug,
      'sku', v_prod.sku,
      'name_ar', v_prod.name_ar,
      'name_en', v_prod.name_en,
      'image', coalesce(v_prod.images[v_img_idx + 1], v_prod.images[1]),
      'color_name_ar', v_color ->> 'name_ar',
      'color_name_en', v_color ->> 'name_en',
      'color_hex', v_color ->> 'hex',
      'size_label_ar', v_size ->> 'label_ar',
      'size_label_en', v_size ->> 'label_en',
      'quantity', v_qty,
      'unit_price', v_unit,
      'line_total', v_unit * v_qty
    );
  end loop;

  if jsonb_array_length(v_unavailable) > 0 then
    return jsonb_build_object('ok', false, 'code', 'stock', 'unavailable', v_unavailable);
  end if;

  return jsonb_build_object('ok', true, 'lines', v_lines, 'total', v_total);
end;
$$;

-- Internal: delivery-details validation (same limits as checkoutFormSchema in src/lib/schemas/order.ts)
create or replace function public._valid_delivery(p_name text, p_region text, p_address text, p_notes text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select char_length(btrim(coalesce(p_name, ''))) between 2 and 80
     and char_length(btrim(coalesce(p_region, ''))) between 2 and 60
     and char_length(btrim(coalesce(p_address, ''))) between 5 and 200
     and char_length(btrim(coalesce(p_notes, ''))) <= 300;
$$;

-- ---------------------------------------------------------------------
-- create_verified_order
-- ---------------------------------------------------------------------
create or replace function public.create_verified_order(
  p_customer_name text,
  p_region_or_city text,
  p_address text,
  p_notes text,
  p_display_currency text,
  p_locale text,
  p_items jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_s public.store_settings%rowtype;
  v_priced jsonb;
  v_display text;
  v_dual boolean;
  v_rate numeric;
  v_total numeric;
  v_total_secondary numeric;
  v_order public.orders%rowtype;
begin
  if not public._valid_delivery(p_customer_name, p_region_or_city, p_address, p_notes)
     or coalesce(p_locale, '') not in ('ar', 'en') then
    return jsonb_build_object('ok', false, 'code', 'validation');
  end if;

  select * into v_s from public.store_settings where id = 1;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'server');
  end if;
  if v_s.whatsapp_number is null then
    return jsonb_build_object('ok', false, 'code', 'no_whatsapp');
  end if;

  v_priced := public._price_order_items(p_items);
  if not (v_priced ->> 'ok')::boolean then
    return v_priced;
  end if;

  v_dual := v_s.enable_dual_currency and v_s.secondary_currency is not null;
  v_display := case
    when p_display_currency = v_s.primary_currency then p_display_currency
    when v_dual and p_display_currency = v_s.secondary_currency then p_display_currency
    else v_s.primary_currency
  end;
  v_rate := case when v_dual then v_s.exchange_rate else 1 end;   -- locked for the life of the order
  v_total := (v_priced ->> 'total')::numeric;
  v_total_secondary := case when v_dual then public.round_secondary(v_total, v_rate) end;

  insert into public.orders (
    customer_name, city, address, notes, locale, items,
    primary_currency, display_currency, exchange_rate_snapshot, total_base, total_secondary
  ) values (
    btrim(p_customer_name), btrim(p_region_or_city), btrim(p_address), nullif(btrim(coalesce(p_notes, '')), ''),
    p_locale, v_priced -> 'lines',
    v_s.primary_currency, v_display, v_rate, v_total, v_total_secondary
  )
  returning * into v_order;

  return jsonb_build_object(
    'ok', true,
    'invoice_code', v_order.invoice_code,
    'edit_token', v_order.edit_token,
    'items', v_order.items,
    'total_base', v_order.total_base,
    'total_secondary', v_order.total_secondary,
    'primary_currency', v_order.primary_currency,
    'secondary_currency', case when v_dual then v_s.secondary_currency end,
    'display_currency', v_order.display_currency,
    'exchange_rate', v_order.exchange_rate_snapshot,
    'whatsapp_number', v_s.whatsapp_number,
    'store_name_ar', v_s.store_name_ar
  );
end;
$$;

-- ---------------------------------------------------------------------
-- get_order_by_token — returns NULL unless code AND token match.
-- Street address is masked once the order is delivered or cancelled.
-- ---------------------------------------------------------------------
create or replace function public.get_order_by_token(p_code text, p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_o public.orders%rowtype;
  v_masked boolean;
begin
  if p_code is null or p_token is null then
    return null;
  end if;

  select * into v_o from public.orders o
  where o.invoice_code = upper(btrim(p_code)) and o.edit_token = p_token;
  if not found then
    return null;
  end if;

  v_masked := v_o.status in ('delivered', 'cancelled');

  return jsonb_build_object(
    'invoice_code', v_o.invoice_code,
    'status', v_o.status,
    'customer_name', v_o.customer_name,
    'city', v_o.city,
    'address', case when v_masked then null else v_o.address end,
    'address_masked', v_masked,
    'notes', v_o.notes,
    'locale', v_o.locale,
    'items', v_o.items,
    'primary_currency', v_o.primary_currency,
    'display_currency', v_o.display_currency,
    'exchange_rate', v_o.exchange_rate_snapshot,
    'total_base', v_o.total_base,
    'total_secondary', v_o.total_secondary,
    'customer_edited_at', v_o.customer_edited_at,
    'created_at', v_o.created_at,
    'updated_at', v_o.updated_at
  );
end;
$$;

-- ---------------------------------------------------------------------
-- update_pending_order — customer self-service edit (Phase 4 UI).
-- Row-locked; re-priced at the LOCKED exchange rate; stamps customer_edited_at.
-- ---------------------------------------------------------------------
create or replace function public.update_pending_order(
  p_code text,
  p_token uuid,
  p_customer_name text,
  p_region_or_city text,
  p_address text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_o public.orders%rowtype;
  v_priced jsonb;
  v_total numeric;
  v_new public.orders%rowtype;
begin
  if p_code is null or p_token is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if not public._valid_delivery(p_customer_name, p_region_or_city, p_address, p_notes) then
    return jsonb_build_object('ok', false, 'code', 'validation');
  end if;

  select * into v_o from public.orders o
  where o.invoice_code = upper(btrim(p_code)) and o.edit_token = p_token
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if v_o.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'locked', 'status', v_o.status);
  end if;

  v_priced := public._price_order_items(p_items);
  if not (v_priced ->> 'ok')::boolean then
    return v_priced;
  end if;
  v_total := (v_priced ->> 'total')::numeric;

  update public.orders set
    customer_name = btrim(p_customer_name),
    city = btrim(p_region_or_city),
    address = btrim(p_address),
    notes = nullif(btrim(coalesce(p_notes, '')), ''),
    items = v_priced -> 'lines',
    total_base = v_total,
    total_secondary = case when v_o.total_secondary is not null
                           then public.round_secondary(v_total, v_o.exchange_rate_snapshot) end,
    customer_edited_at = now()
  where id = v_o.id
  returning * into v_new;

  return jsonb_build_object(
    'ok', true,
    'invoice_code', v_new.invoice_code,
    'status', v_new.status,
    'previous', jsonb_build_object(
      'customer_name', v_o.customer_name, 'city', v_o.city, 'address', v_o.address, 'notes', v_o.notes,
      'items', v_o.items, 'total_base', v_o.total_base, 'total_secondary', v_o.total_secondary
    ),
    'items', v_new.items,
    'total_base', v_new.total_base,
    'total_secondary', v_new.total_secondary,
    'primary_currency', v_new.primary_currency,
    'display_currency', v_new.display_currency,
    'customer_edited_at', v_new.customer_edited_at
  );
end;
$$;

-- ---------------------------------------------------------------------
-- cancel_pending_order
-- ---------------------------------------------------------------------
create or replace function public.cancel_pending_order(p_code text, p_token uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_o public.orders%rowtype;
begin
  if p_code is null or p_token is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select * into v_o from public.orders o
  where o.invoice_code = upper(btrim(p_code)) and o.edit_token = p_token
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if v_o.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'locked', 'status', v_o.status);
  end if;

  update public.orders set status = 'cancelled', customer_edited_at = now() where id = v_o.id;

  return jsonb_build_object(
    'ok', true,
    'invoice_code', v_o.invoice_code,
    'status', 'cancelled',
    'total_base', v_o.total_base,
    'primary_currency', v_o.primary_currency
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Admin-only cleanup: delete cancelled orders older than N days.
-- ---------------------------------------------------------------------
create or replace function public.admin_purge_cancelled_orders(p_older_than_days int default 90)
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
  delete from public.orders
  where status = 'cancelled' and updated_at < now() - make_interval(days => greatest(p_older_than_days, 1));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- EXECUTE grants (Supabase grants new functions to anon by default → revoke first)
-- ---------------------------------------------------------------------
revoke execute on function
  public.round_secondary(numeric, numeric),
  public._price_order_items(jsonb),
  public._valid_delivery(text, text, text, text),
  public.create_verified_order(text, text, text, text, text, text, jsonb),
  public.get_order_by_token(text, uuid),
  public.update_pending_order(text, uuid, text, text, text, text, jsonb),
  public.cancel_pending_order(text, uuid),
  public.admin_purge_cancelled_orders(int),
  public.normalize_search(text),
  public.products_search_text(),
  public.set_updated_at()
from public, anon, authenticated;

grant execute on function
  public.create_verified_order(text, text, text, text, text, text, jsonb),
  public.get_order_by_token(text, uuid),
  public.update_pending_order(text, uuid, text, text, text, text, jsonb),
  public.cancel_pending_order(text, uuid),
  public.round_secondary(numeric, numeric),
  public.normalize_search(text)
to anon, authenticated;

grant execute on function public.admin_purge_cancelled_orders(int) to authenticated;   -- checks is_admin() inside
