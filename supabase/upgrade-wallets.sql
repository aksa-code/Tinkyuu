-- Upgrade database Tinkyu yang sudah berisi data ke skema dompet & transfer.
-- Jalankan seluruh file ini di SQL Editor Supabase.
-- Aman dijalankan ulang: tabel/kolom dibuat hanya jika belum ada, dan data lama
-- dipindahkan ke dompet "Dompet Utama" satu kali.

begin;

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

alter table public.categories add column if not exists kind text;
update public.categories set kind = 'expense' where kind is null;
alter table public.categories alter column kind set default 'expense';
alter table public.categories alter column kind set not null;
alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories add constraint categories_kind_check
  check (kind in ('expense', 'income'));

alter table public.wallets add column if not exists icon text;
update public.wallets
set icon = case kind
  when 'cash' then 'cash'
  when 'bank' then 'bank'
  when 'ewallet' then 'ewallet'
  else 'wallet'
end
where icon is null;
alter table public.wallets alter column icon set default 'wallet';
alter table public.wallets alter column icon set not null;
alter table public.wallets drop constraint if exists wallets_icon_check;
alter table public.wallets add constraint wallets_icon_check
  check (icon in ('wallet', 'cash', 'bank', 'card', 'ewallet', 'piggy', 'coins', 'vault'));

alter table public.transactions add column if not exists wallet_id uuid;
alter table public.transactions add column if not exists to_wallet_id uuid;

insert into public.wallets (workspace_id, name, kind, icon, color, initial_balance, include_in_total, sort_order)
select w.id, 'Dompet Utama', 'cash', 'cash', '#15803D', 0, true, 1
from public.workspaces w
where exists (
  select 1 from public.transactions t
  where t.workspace_id = w.id and t.wallet_id is null
)
and not exists (
  select 1 from public.wallets wl where wl.workspace_id = w.id
);

update public.transactions t
set wallet_id = wl.id
from (
  select distinct on (workspace_id) workspace_id, id
  from public.wallets
  order by workspace_id, sort_order asc, created_at asc
) wl
where t.workspace_id = wl.workspace_id and t.wallet_id is null;

alter table public.transactions alter column wallet_id set not null;

alter table public.transactions drop constraint if exists transactions_type_check;
alter table public.transactions add constraint transactions_type_check
  check (type in ('expense', 'income', 'transfer'));

alter table public.transactions drop constraint if exists transactions_transfer_fields_check;
alter table public.transactions add constraint transactions_transfer_fields_check
  check (
    (type = 'transfer' and to_wallet_id is not null and wallet_id <> to_wallet_id and category_id is null)
    or (type in ('expense', 'income') and to_wallet_id is null)
  );

alter table public.transactions drop constraint if exists transactions_wallet_fk;
alter table public.transactions add constraint transactions_wallet_fk
  foreign key (workspace_id, wallet_id)
  references public.wallets(workspace_id, id)
  on delete cascade;

alter table public.transactions drop constraint if exists transactions_to_wallet_fk;
alter table public.transactions add constraint transactions_to_wallet_fk
  foreign key (workspace_id, to_wallet_id)
  references public.wallets(workspace_id, id)
  on delete cascade;

insert into public.categories (workspace_id, name, kind, icon, color, monthly_limit, sort_order)
select w.id, v.name, 'income', v.icon, v.color, 0, v.sort_order
from public.workspaces w
cross join (
  values
    ('Gaji', 'other', '#15803D', 1),
    ('Bonus', 'other', '#65A30D', 2),
    ('Lainnya', 'other', '#64748B', 3)
) as v(name, icon, color, sort_order)
where not exists (
  select 1 from public.categories c
  where c.workspace_id = w.id and c.kind = 'income'
);

create index if not exists idx_categories_workspace_kind on public.categories(workspace_id, kind, sort_order);
create index if not exists idx_wallets_workspace on public.wallets(workspace_id, sort_order);
create index if not exists idx_wallet_adjustments_wallet on public.wallet_adjustments(wallet_id, occurred_at desc);
create index if not exists idx_transactions_wallet on public.transactions(workspace_id, wallet_id);
create index if not exists idx_transactions_to_wallet on public.transactions(workspace_id, to_wallet_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wallets_touch_updated_at on public.wallets;
create trigger wallets_touch_updated_at
before update on public.wallets
for each row execute function public.touch_updated_at();

drop trigger if exists wallet_adjustments_touch_updated_at on public.wallet_adjustments;
create trigger wallet_adjustments_touch_updated_at
before update on public.wallet_adjustments
for each row execute function public.touch_updated_at();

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

alter table public.wallets enable row level security;
alter table public.wallet_adjustments enable row level security;

revoke all on table public.wallets, public.wallet_adjustments from anon, authenticated;
revoke all on table public.wallet_balances from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.wallets, public.wallet_adjustments to service_role;
grant select on table public.wallet_balances to service_role;

commit;
