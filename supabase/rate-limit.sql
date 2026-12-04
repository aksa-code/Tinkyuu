-- Rate limiting lintas instance. Jalankan sekali pada database yang sudah ada.
-- Aplikasi tetap berjalan dengan limiter lokal bila fungsi ini belum dibuat.

create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null
);

alter table public.rate_limits enable row level security;

create index if not exists rate_limits_reset_at_idx on public.rate_limits (reset_at);

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_ms integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_window interval := make_interval(secs => p_window_ms / 1000.0);
  v_row public.rate_limits%rowtype;
begin
  delete from public.rate_limits where reset_at < v_now - interval '1 day';

  insert into public.rate_limits as rl (key, count, reset_at)
  values (p_key, 1, v_now + v_window)
  on conflict (key) do update
    set count = case when rl.reset_at <= v_now then 1 else rl.count + 1 end,
        reset_at = case when rl.reset_at <= v_now then v_now + v_window else rl.reset_at end
  returning * into v_row;

  allowed := v_row.count <= p_limit;
  retry_after_seconds := case
    when allowed then 0
    else greatest(1, ceil(extract(epoch from (v_row.reset_at - v_now))))::integer
  end;

  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
