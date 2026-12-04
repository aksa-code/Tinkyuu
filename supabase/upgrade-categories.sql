-- Upgrade database Tinkyu agar mendukung ikon kategori baru.
-- Jalankan seluruh file ini di SQL Editor Supabase.
-- Aman dijalankan ulang.

begin;

alter table public.categories drop constraint if exists categories_icon_check;
alter table public.categories add constraint categories_icon_check
  check (
    icon in (
      'food', 'transport', 'shopping', 'bills', 'entertainment', 'health', 'home',
      'education', 'gift', 'savings', 'debt', 'work', 'other'
    )
  );

commit;
