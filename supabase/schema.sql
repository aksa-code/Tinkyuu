-- Skema database Tinkyu untuk Supabase (PostgreSQL).
-- Jalankan seluruh skrip ini di SQL Editor Supabase.
--
-- PRASYARAT EKSEKUSI:
-- 1. Database Supabase baru/kosong, PostgreSQL 15+ (untuk ON DELETE SET NULL kolom).
-- 2. Tabel public.workspaces berisi 0 atau 1 baris (konsep satu ruang bersama).
-- 3. Role anon, authenticated, dan service_role tersedia (default Supabase).
-- 4. Skrip ini untuk database baru/kosong. Untuk database yang sudah berisi data,
--    jalankan supabase/upgrade-wallets.sql terlebih dahulu.
--
-- Skrip idempoten untuk database baru dan aman dijalankan ulang selama skema sama.

create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Ruang Tinkyu' check (char_length(name) between 1 and 60),
  passcode_hash text not null,
  cycle_start_day smallint not null default 1 check (cycle_start_day between 1 and 28),
  partner_a_avatar text,
  partner_b_avatar text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tinkyu adalah satu ruang bersama untuk dua orang, jadi hanya boleh ada satu baris workspace.
create unique index if not exists workspaces_singleton_idx on public.workspaces ((true));

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'expense' check (kind in ('expense', 'income')),
  icon text not null default 'other' check (
    icon in (
      'food', 'transport', 'shopping', 'bills', 'entertainment', 'health', 'home',
      'education', 'gift', 'savings', 'debt', 'work', 'other'
    )
  ),
  color text not null default '#15803D' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  monthly_limit bigint not null default 0 check (monthly_limit >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'cash' check (kind in ('cash', 'bank', 'ewallet', 'other')),
  icon text not null default 'wallet' check (icon in ('wallet', 'cash', 'bank', 'card', 'ewallet', 'piggy', 'coins', 'vault')),
  color text not null default '#15803D' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  initial_balance bigint not null default 0 check (initial_balance >= 0),
  include_in_total boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount bigint not null check (amount > 0),
  category_id uuid,
  wallet_id uuid not null,
  to_wallet_id uuid,
  occurred_at date not null default current_date,
  note text not null default '' check (char_length(note) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- ON DELETE SET NULL (category_id) memerlukan PostgreSQL 15+. Supabase sudah memenuhinya.
  foreign key (workspace_id, category_id)
    references public.categories(workspace_id, id)
    on delete set null (category_id),
  foreign key (workspace_id, wallet_id)
    references public.wallets(workspace_id, id)
    on delete cascade,
  foreign key (workspace_id, to_wallet_id)
    references public.wallets(workspace_id, id)
    on delete cascade,
  check (
    (type = 'transfer' and to_wallet_id is not null and wallet_id <> to_wallet_id and category_id is null)
    or (type in ('expense', 'income') and to_wallet_id is null)
  )
);

create table if not exists public.wallet_adjustments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  wallet_id uuid not null,
  amount_delta bigint not null check (amount_delta <> 0),
  note text not null default '' check (char_length(note) <= 160),
  occurred_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, wallet_id)
    references public.wallets(workspace_id, id)
    on delete cascade
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  target_amount bigint not null check (target_amount > 0),
  current_amount bigint not null default 0 check (current_amount >= 0),
  target_date date,
  note text not null default '' check (char_length(note) <= 160),
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table if not exists public.goal_entries (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  entry_type text not null check (entry_type in ('deposit', 'withdraw')),
  amount bigint not null check (amount > 0),
  note text not null default '' check (char_length(note) <= 160),
  occurred_at date not null default current_date,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, goal_id)
    references public.goals(workspace_id, id)
    on delete cascade
);

create index if not exists idx_categories_workspace on public.categories(workspace_id, sort_order);
create index if not exists idx_categories_workspace_kind on public.categories(workspace_id, kind, sort_order);
create index if not exists idx_wallets_workspace on public.wallets(workspace_id, sort_order);
create index if not exists idx_wallet_adjustments_wallet on public.wallet_adjustments(wallet_id, occurred_at desc);
create index if not exists idx_transactions_workspace_date on public.transactions(workspace_id, occurred_at desc);
create index if not exists idx_transactions_category on public.transactions(category_id);
create index if not exists idx_transactions_workspace_category on public.transactions(workspace_id, category_id);
create index if not exists idx_transactions_wallet on public.transactions(workspace_id, wallet_id);
create index if not exists idx_transactions_to_wallet on public.transactions(workspace_id, to_wallet_id);
create index if not exists idx_goals_workspace on public.goals(workspace_id, created_at desc);
create index if not exists idx_goal_entries_goal on public.goal_entries(goal_id, occurred_at desc);
create index if not exists idx_goal_entries_workspace on public.goal_entries(workspace_id, occurred_at desc);
create index if not exists idx_goal_entries_workspace_goal on public.goal_entries(workspace_id, goal_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workspaces_touch_updated_at on public.workspaces;
create trigger workspaces_touch_updated_at
before update on public.workspaces
for each row execute function public.touch_updated_at();

drop trigger if exists transactions_touch_updated_at on public.transactions;
create trigger transactions_touch_updated_at
before update on public.transactions
for each row execute function public.touch_updated_at();

drop trigger if exists wallets_touch_updated_at on public.wallets;
create trigger wallets_touch_updated_at
before update on public.wallets
for each row execute function public.touch_updated_at();

drop trigger if exists wallet_adjustments_touch_updated_at on public.wallet_adjustments;
create trigger wallet_adjustments_touch_updated_at
before update on public.wallet_adjustments
for each row execute function public.touch_updated_at();

drop trigger if exists goals_touch_updated_at on public.goals;
create trigger goals_touch_updated_at
before update on public.goals
for each row execute function public.touch_updated_at();

-- Status goal selalu diturunkan dari current_amount vs target_amount.
-- Trigger ini juga menimpa status yang dikirim API/RPC agar tidak ada nilai basi.
create or replace function public.sync_goal_status()
returns trigger
language plpgsql
as $$
begin
  new.status := case
    when new.current_amount >= new.target_amount then 'completed'
    else 'active'
  end;
  return new;
end;
$$;

drop trigger if exists goals_sync_status on public.goals;
create trigger goals_sync_status
before insert or update on public.goals
for each row execute function public.sync_goal_status();

-- Mutasi goal dilakukan atomik: kunci goal, cek saldo, catat entri, lalu perbarui goal.
-- Status goal tidak ditulis di sini; trigger goals_sync_status yang menentukannya.
create or replace function public.add_goal_entry(
  p_workspace_id uuid,
  p_goal_id uuid,
  p_entry_type text,
  p_amount bigint,
  p_note text,
  p_occurred_at date
)
returns setof public.goals
language plpgsql
security invoker
as $$
declare
  v_goal public.goals;
  v_next bigint;
begin
  if p_entry_type not in ('deposit', 'withdraw') then
    raise exception 'Jenis mutasi goal tidak valid.' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal harus lebih besar dari Rp 0.' using errcode = '22023';
  end if;

  select * into v_goal
  from public.goals
  where id = p_goal_id and workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Goal tidak ditemukan.' using errcode = 'P0002';
  end if;

  if p_entry_type = 'withdraw' and p_amount > v_goal.current_amount then
    raise exception 'Nominal penarikan melebihi dana yang terkumpul pada goal ini.' using errcode = '22023';
  end if;

  v_next := case
    when p_entry_type = 'deposit' then v_goal.current_amount + p_amount
    else v_goal.current_amount - p_amount
  end;

  insert into public.goal_entries (goal_id, workspace_id, entry_type, amount, note, occurred_at)
  values (p_goal_id, p_workspace_id, p_entry_type, p_amount, coalesce(p_note, ''), p_occurred_at);

  update public.goals
  set current_amount = v_next, updated_at = now()
  where id = p_goal_id and workspace_id = p_workspace_id
  returning * into v_goal;

  return next v_goal;
  return;
end;
$$;

revoke all on function public.add_goal_entry(uuid, uuid, text, bigint, text, date)
  from public, anon, authenticated;
grant execute on function public.add_goal_entry(uuid, uuid, text, bigint, text, date)
  to service_role;

-- Saldo dompet diturunkan dari saldo awal, penyesuaian, transaksi, dan transfer.
create or replace view public.wallet_balances
with (security_invoker = true)
as
select
  w.id as wallet_id,
  w.workspace_id,
  (
    w.initial_balance
    + coalesce((select sum(a.amount_delta) from public.wallet_adjustments a where a.workspace_id = w.workspace_id and a.wallet_id = w.id), 0)
    + coalesce((select sum(t.amount) from public.transactions t where t.workspace_id = w.workspace_id and t.type = 'income' and t.wallet_id = w.id), 0)
    - coalesce((select sum(t.amount) from public.transactions t where t.workspace_id = w.workspace_id and t.type = 'expense' and t.wallet_id = w.id), 0)
    - coalesce((select sum(t.amount) from public.transactions t where t.workspace_id = w.workspace_id and t.type = 'transfer' and t.wallet_id = w.id), 0)
    + coalesce((select sum(t.amount) from public.transactions t where t.workspace_id = w.workspace_id and t.type = 'transfer' and t.to_wallet_id = w.id), 0)
  )::bigint as balance
from public.wallets w;

-- RLS aktif tanpa policy berarti akses langsung dari anon/authenticated ditolak.
-- Aplikasi hanya mengakses data lewat route server yang memakai service role.
alter table public.workspaces enable row level security;
alter table public.categories enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.wallet_adjustments enable row level security;
alter table public.goals enable row level security;
alter table public.goal_entries enable row level security;

revoke all on table public.workspaces, public.categories, public.wallets, public.transactions,
  public.wallet_adjustments, public.goals, public.goal_entries
from anon, authenticated;
revoke all on table public.wallet_balances from anon, authenticated;

-- Aplikasi mengakses data lewat service role, jadi beri hak eksplisit ke role tersebut.
grant usage on schema public to service_role;
grant select, insert, update, delete on table
  public.workspaces, public.categories, public.wallets, public.transactions,
  public.wallet_adjustments, public.goals, public.goal_entries
  to service_role;
grant select on table public.wallet_balances to service_role;

-- Rate limiting lintas instance (juga tersedia terpisah di supabase/rate-limit.sql).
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
