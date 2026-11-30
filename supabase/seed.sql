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
