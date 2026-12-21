-- =====================================================================
-- Istanbul Moda — 006 order-link attempt limit
-- 10 failed order lookups (wrong / missing token) from one device within
-- 5 minutes → that device waits 5 minutes. The key is a SHA-256 hash of the
-- client IP computed by the Next.js server (no raw IPs are stored).
-- =====================================================================

create table if not exists public.order_lookup_failures (
  key           text primary key,
  fails         int not null default 0,
  window_start  timestamptz not null default now(),
  blocked_until timestamptz
);

alter table public.order_lookup_failures enable row level security;
-- No policies and no table grants: only the security-definer functions below touch it.
revoke all on public.order_lookup_failures from anon, authenticated;

-- Seconds the caller must still wait (0 = allowed).
create or replace function public.order_rate_wait(p_key text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select greatest(0, ceil(extract(epoch from (f.blocked_until - now())))::int)
       from public.order_lookup_failures f
      where f.key = p_key and f.blocked_until > now()),
    0);
$$;

-- Records one failed attempt; returns the wait in seconds (0 while under the limit).
create or replace function public.order_rate_fail(p_key text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.order_lookup_failures;
begin
  if p_key is null or length(p_key) <> 64 then
    return 0;
  end if;

  insert into public.order_lookup_failures as f (key, fails, window_start)
  values (p_key, 1, now())
  on conflict (key) do update
    set fails = case when f.window_start < now() - interval '5 minutes' then 1 else f.fails + 1 end,
        window_start = case when f.window_start < now() - interval '5 minutes' then now() else f.window_start end,
        blocked_until = case
          when f.window_start >= now() - interval '5 minutes' and f.fails + 1 >= 10 then now() + interval '5 minutes'
          else f.blocked_until end
  returning * into v;

  -- housekeeping: drop rows idle for a day
  delete from public.order_lookup_failures
   where window_start < now() - interval '1 day'
     and (blocked_until is null or blocked_until < now());

  return case when v.blocked_until > now()
              then ceil(extract(epoch from (v.blocked_until - now())))::int else 0 end;
end;
$$;

revoke all on function public.order_rate_wait(text) from public;
revoke all on function public.order_rate_fail(text) from public;
grant execute on function public.order_rate_wait(text) to anon, authenticated;
grant execute on function public.order_rate_fail(text) to anon, authenticated;
