-- =============================================================================
-- query.sql — Setup lengkap Supabase: migration + seed demo
-- Jalankan sekali di Supabase SQL Editor.
-- Akun demo: demo@anvora.id / Demo12345!
-- =============================================================================
-- =============================================================================
-- 0001_init.sql — Skema awal aplikasi pencatatan keuangan personal
-- Aman dijalankan berulang (idempotent).
-- =============================================================================

set search_path = public, extensions;

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Enum
-- -----------------------------------------------------------------------------

do $$
begin
  if to_regtype('public.category_kind') is null then
    create type public.category_kind as enum ('income', 'expense');
  end if;
  if to_regtype('public.transaction_type') is null then
    create type public.transaction_type as enum ('income', 'expense');
  end if;
  if to_regtype('public.wallet_type') is null then
    create type public.wallet_type as enum ('cash', 'bank', 'e_wallet', 'other');
  end if;
  if to_regtype('public.wallet_purpose') is null then
    create type public.wallet_purpose as enum ('operational', 'emergency', 'savings', 'investment');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Fungsi updated_at
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Tabel
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text        not null default '',
  currency    char(3)     not null default 'IDR',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade,
  kind       public.category_kind  not null,
  name       text                  not null check (char_length(trim(name)) > 0),
  is_system  boolean               not null default false,
  created_at timestamptz           not null default now(),
  constraint categories_owner_check check (
    (is_system and user_id is null) or (not is_system and user_id is not null)
  )
);

create unique index if not exists categories_unique_name
  on public.categories (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, lower(name));

create index if not exists categories_user_id_idx
  on public.categories (user_id) where user_id is not null;

create table if not exists public.wallets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (char_length(trim(name)) > 0),
  type            public.wallet_type   not null default 'cash',
  purpose         public.wallet_purpose not null default 'operational',
  opening_balance numeric(15,2)         not null default 0 check (opening_balance >= 0),
  created_at      timestamptz           not null default now(),
  updated_at      timestamptz           not null default now()
);

create index if not exists wallets_user_id_idx on public.wallets (user_id);

create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type        public.transaction_type not null,
  amount      numeric(15,2)           not null check (amount > 0),
  occurred_at timestamptz             not null default now(),
  category_id uuid                    not null references public.categories (id) on delete restrict,
  wallet_id   uuid                    not null references public.wallets (id) on delete restrict,
  note        text check (note is null or char_length(note) <= 500),
  created_at  timestamptz             not null default now(),
  updated_at  timestamptz             not null default now()
);

create index if not exists transactions_user_occurred_idx
  on public.transactions (user_id, occurred_at desc);

create index if not exists transactions_user_type_occurred_idx
  on public.transactions (user_id, type, occurred_at desc);

create index if not exists transactions_user_category_idx
  on public.transactions (user_id, category_id);

create index if not exists transactions_user_wallet_idx
  on public.transactions (user_id, wallet_id);

-- -----------------------------------------------------------------------------
-- 4. Trigger updated_at
-- -----------------------------------------------------------------------------

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Validasi transaksi
-- -----------------------------------------------------------------------------

create or replace function public.validate_transaction()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_kind public.category_kind;
begin
  select kind into v_kind from public.categories where id = new.category_id;

  if v_kind is null then
    raise exception 'Kategori tidak ditemukan';
  end if;

  if v_kind::text <> new.type::text then
    raise exception 'Kategori % tidak cocok untuk transaksi %', v_kind, new.type;
  end if;

  if not exists (
    select 1 from public.categories c
    where c.id = new.category_id
      and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'Kategori bukan milik user ini';
  end if;

  if not exists (
    select 1 from public.wallets w
    where w.id = new.wallet_id and w.user_id = new.user_id
  ) then
    raise exception 'Sumber dana bukan milik user ini';
  end if;

  return new;
end $$;

drop trigger if exists transactions_validate on public.transactions;
create trigger transactions_validate
  before insert or update of type, category_id, wallet_id, user_id on public.transactions
  for each row execute function public.validate_transaction();

-- -----------------------------------------------------------------------------
-- 6. Kategori sistem
-- -----------------------------------------------------------------------------

insert into public.categories (kind, name, is_system) values
  ('expense', 'Kebutuhan pribadi', true),
  ('expense', 'kesehatan',         true),
  ('expense', 'makan minum',       true),
  ('expense', 'transportasi',      true),
  ('expense', 'lain lain',         true),
  ('income',  'gaji',              true),
  ('income',  'penghasilan tambahan', true),
  ('income',  'lain-lain',         true)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 7. Auto setup profil & wallet saat user baru daftar
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.wallets (user_id, name, type, purpose, opening_balance)
  values
    (new.id, 'Dompet Tunai',  'cash',  'operational', 0),
    (new.id, 'Rekening BCA',  'bank',  'operational', 0),
    (new.id, 'Dana Darurat',  'bank',  'emergency',   0),
    (new.id, 'Tabungan',      'bank',  'savings',     0),
    (new.id, 'Investasi',     'other', 'investment',  0)
  where not exists (select 1 from public.wallets w where w.user_id = new.id);

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill untuk user yang sudah ada sebelum migrasi ini dipasang.
insert into public.profiles (id, full_name)
select u.id,
       coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

insert into public.wallets (user_id, name, type, purpose, opening_balance)
select u.id, v.name, v.type, v.purpose, 0
from auth.users u
cross join (
  values
    ('Dompet Tunai',  'cash'::public.wallet_type,  'operational'::public.wallet_purpose),
    ('Rekening BCA',  'bank'::public.wallet_type,  'operational'::public.wallet_purpose),
    ('Dana Darurat',  'bank'::public.wallet_type,  'emergency'::public.wallet_purpose),
    ('Tabungan',      'bank'::public.wallet_type,  'savings'::public.wallet_purpose),
    ('Investasi',     'other'::public.wallet_type, 'investment'::public.wallet_purpose)
) as v(name, type, purpose)
where not exists (
  select 1 from public.wallets w where w.user_id = u.id and w.name = v.name
);

-- -----------------------------------------------------------------------------
-- 8. View turunan
-- -----------------------------------------------------------------------------

drop view if exists public.monthly_cashflow;
drop view if exists public.wallet_balances;

create view public.wallet_balances
with (security_invoker = true)
as
select
  w.id,
  w.user_id,
  w.name,
  w.type,
  w.purpose,
  w.opening_balance,
  coalesce(sum(
    case
      when t.type = 'income'  then t.amount
      when t.type = 'expense' then -t.amount
      else 0
    end
  ), 0) as flows,
  (w.opening_balance + coalesce(sum(
    case
      when t.type = 'income'  then t.amount
      when t.type = 'expense' then -t.amount
      else 0
    end
  ), 0)) as balance,
  w.updated_at
from public.wallets w
left join public.transactions t
  on t.wallet_id = w.id
 and t.occurred_at <= now() -- transaksi yang belum terjadi tidak masuk saldo
group by w.id, w.user_id, w.name, w.type, w.purpose, w.opening_balance, w.updated_at;

create view public.monthly_cashflow
with (security_invoker = true)
as
select
  user_id,
  date_trunc('month', occurred_at at time zone 'Asia/Jakarta')::date as month,
  sum(case when type = 'income'  then amount else 0 end) as income,
  sum(case when type = 'expense' then amount else 0 end) as expense
from public.transactions
group by user_id, date_trunc('month', occurred_at at time zone 'Asia/Jakarta')::date;

-- -----------------------------------------------------------------------------
-- 9. Row Level Security
-- -----------------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.wallets      enable row level security;
alter table public.transactions enable row level security;

-- profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- categories
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select using (user_id is null or user_id = auth.uid());

drop policy if exists categories_insert_custom on public.categories;
create policy categories_insert_custom on public.categories
  for insert with check (user_id = auth.uid() and is_system = false);

drop policy if exists categories_update_custom on public.categories;
create policy categories_update_custom on public.categories
  for update using (user_id = auth.uid() and is_system = false)
  with check (user_id = auth.uid() and is_system = false);

drop policy if exists categories_delete_custom on public.categories;
create policy categories_delete_custom on public.categories
  for delete using (user_id = auth.uid() and is_system = false);

-- wallets
drop policy if exists wallets_select_own on public.wallets;
create policy wallets_select_own on public.wallets
  for select using (auth.uid() = user_id);

drop policy if exists wallets_insert_own on public.wallets;
create policy wallets_insert_own on public.wallets
  for insert with check (auth.uid() = user_id);

drop policy if exists wallets_update_own on public.wallets;
create policy wallets_update_own on public.wallets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists wallets_delete_own on public.wallets;
create policy wallets_delete_own on public.wallets
  for delete using (auth.uid() = user_id);

-- transactions
drop policy if exists transactions_select_own on public.transactions;
create policy transactions_select_own on public.transactions
  for select using (auth.uid() = user_id);

drop policy if exists transactions_insert_own on public.transactions;
create policy transactions_insert_own on public.transactions
  for insert with check (auth.uid() = user_id);

drop policy if exists transactions_update_own on public.transactions;
create policy transactions_update_own on public.transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists transactions_delete_own on public.transactions;
create policy transactions_delete_own on public.transactions
  for delete using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 10. Hak akses
-- -----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories, public.profiles, public.wallets, public.transactions to authenticated;
grant select on public.wallet_balances, public.monthly_cashflow to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- =============================================================================
-- seed.sql — Data demo untuk akun: demo@anvora.id / Demo12345!
-- Jalankan SETELAH 0001_init.sql. Aman dijalankan berulang.
-- =============================================================================

set search_path = public, extensions;
set timezone = 'Asia/Jakarta';

-- -----------------------------------------------------------------------------
-- 1. Auth user demo
-- -----------------------------------------------------------------------------

-- Tabel sementara menampung id user demo. User bisa saja sudah dibuat manual
-- lewat Dashboard dengan UUID berbeda, jadi semua data app mengikuti id ini.
drop table if exists seed_user;
create temp table seed_user (id uuid primary key);

insert into seed_user (id)
select id from auth.users where email = 'demo@anvora.id';

-- Buat user hanya jika belum ada.
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  '00000000-0000-0000-0000-000000000000'::uuid,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'authenticated',
  'authenticated',
  'demo@anvora.id',
  crypt('Demo12345!', gen_salt('bf')),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Demo Pengguna"}'::jsonb,
  now(),
  now()
where not exists (select 1 from seed_user);

-- Pastikan kata sandi demo selalu benar, termasuk jika user sudah ada.
update auth.users
set
  encrypted_password = crypt('Demo12345!', gen_salt('bf')),
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
  raw_user_meta_data = '{"full_name":"Demo Pengguna"}'::jsonb,
  updated_at = now()
where email = 'demo@anvora.id';

-- Refresh id final (dipakai seluruh seed di bawah).
delete from seed_user;
insert into seed_user (id)
select id from auth.users where email = 'demo@anvora.id';

-- Kompatibel dengan dua versi skema auth.identities Supabase.
do $$
declare
  v_user_id   uuid := (select id from seed_user);
  v_identity  jsonb := jsonb_build_object(
    'sub', v_user_id::text,
    'email', 'demo@anvora.id',
    'email_verified', true
  );
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'auth'
      and table_name = 'identities'
      and column_name = 'provider_id'
  ) then
    insert into auth.identities (
      provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    )
    values (
      v_user_id::text, v_user_id, v_identity, 'email',
      now(), now(), now()
    )
    on conflict do nothing;
  else
    insert into auth.identities (
      id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    )
    values (
      v_user_id::text, v_user_id, v_identity, 'email',
      now(), now(), now()
    )
    on conflict do nothing;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Profil & wallet demo
-- Trigger handle_new_user sudah membuat 5 wallet; di sini kita isi saldo awal.
-- -----------------------------------------------------------------------------

update public.profiles
set full_name = 'Demo Pengguna', currency = 'IDR'
where id = (select id from seed_user);

update public.wallets set type = 'cash',  purpose = 'operational', opening_balance =  1500000 where user_id = (select id from seed_user) and name = 'Dompet Tunai';
update public.wallets set type = 'bank',  purpose = 'operational', opening_balance = 12000000 where user_id = (select id from seed_user) and name = 'Rekening BCA';
update public.wallets set type = 'bank',  purpose = 'emergency',   opening_balance = 45000000 where user_id = (select id from seed_user) and name = 'Dana Darurat';
update public.wallets set type = 'bank',  purpose = 'savings',     opening_balance = 180000000 where user_id = (select id from seed_user) and name = 'Tabungan';
update public.wallets set type = 'other', purpose = 'investment',  opening_balance = 30000000 where user_id = (select id from seed_user) and name = 'Investasi';

-- -----------------------------------------------------------------------------
-- 3. Transaksi 6 bulan terakhir
-- -----------------------------------------------------------------------------

delete from public.transactions
where user_id = (select id from seed_user)
  and note like '[seed]%';

with months as (
  select
    g.offset_value as n,
    date_trunc('month', now()) - make_interval(months => g.offset_value) as month,
    case g.offset_value
      when 5 then 0.92
      when 4 then 1.05
      when 3 then 0.97
      when 2 then 1.12
      when 1 then 0.88
      else 1.00
    end as factor
  from generate_series(5, 0, -1) as g(offset_value)
)
insert into public.transactions (user_id, type, amount, occurred_at, category_id, wallet_id, note)
select
  (select id from seed_user),
  'income'::public.transaction_type,
  14000000,
  m.month + make_interval(hours => 8),
  c.id,
  w.id,
  '[seed] Gaji bulanan'
from months m
cross join public.categories c
cross join public.wallets w
where c.is_system and c.name = 'gaji'
  and w.user_id = (select id from seed_user) and w.name = 'Rekening BCA';

with months as (
  select g.offset_value as n, date_trunc('month', now()) - make_interval(months => g.offset_value) as month
  from generate_series(5, 0, -1) as g(offset_value)
)
insert into public.transactions (user_id, type, amount, occurred_at, category_id, wallet_id, note)
select
  (select id from seed_user),
  'income'::public.transaction_type,
  1200000 + (m.n % 3) * 350000,
  m.month + make_interval(days => 9, hours => 15),
  c.id,
  w.id,
  '[seed] Penghasilan tambahan'
from months m
cross join public.categories c
cross join public.wallets w
where m.n in (5, 3, 1)
  and c.is_system and c.name = 'penghasilan tambahan'
  and w.user_id = (select id from seed_user) and w.name = 'Rekening BCA';

with months as (
  select
    g.offset_value as n,
    date_trunc('month', now()) - make_interval(months => g.offset_value) as month,
    case g.offset_value
      when 5 then 0.92
      when 4 then 1.05
      when 3 then 0.97
      when 2 then 1.12
      when 1 then 0.88
      else 1.00
    end as factor
  from generate_series(5, 0, -1) as g(offset_value)
),
expense_seed (category_name, amount, wallet_name, note, day, hour) as (
  values
    ('Kebutuhan pribadi', 2500000, 'Rekening BCA', 'Belanja kebutuhan rumah',  3,  9),
    ('makan minum',       1200000, 'Dompet Tunai',  'Makan siang & kopi',       5, 12),
    ('transportasi',       650000, 'Dompet Tunai',  'Bensin & transport',       6,  8),
    ('kesehatan',          900000, 'Rekening BCA',  'Obat & vitamin',           8, 10),
    ('makan minum',       1800000, 'Rekening BCA',  'Makan malam keluarga',    12, 19),
    ('Kebutuhan pribadi', 1350000, 'Rekening BCA',  'Tagihan listrik & air',   15, 14),
    ('transportasi',       420000, 'Dompet Tunai',  'Parkir & tol',            17, 18),
    ('lain lain',          550000, 'Dompet Tunai',  'Barang kecil',            18, 20),
    ('kesehatan',         1100000, 'Rekening BCA',  'Konsultasi dokter',       20, 11)
)
insert into public.transactions (user_id, type, amount, occurred_at, category_id, wallet_id, note)
select
  (select id from seed_user),
  'expense'::public.transaction_type,
  round(s.amount * m.factor, 2),
  m.month + make_interval(days => s.day - 1, hours => s.hour),
  c.id,
  w.id,
  '[seed] ' || s.note
from months m
cross join expense_seed s
cross join public.categories c
cross join public.wallets w
where c.is_system and c.name = s.category_name
  and w.user_id = (select id from seed_user)
  and w.name = s.wallet_name;

-- Ringkas: pastikan statistik view bisa dipakai.
analyze public.transactions;
analyze public.wallets;

