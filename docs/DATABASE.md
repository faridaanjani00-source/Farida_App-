# Rancangan Database — Supabase / PostgreSQL

## 1. Diagram Hubungan (ERD)

```text
auth.users
   │ 1
   ├──< profiles              (1:1, id = auth.users.id)
   ├──< wallets               (1:N)
   ├──< transactions          (1:N)
   └──< categories            (1:N, hanya kategori custom)

categories (id)
   │ 1
   └──< transactions (category_id)

wallets (id)
   │ 1
   └──< transactions (wallet_id)

views
   ├─ wallet_balances     → saldo per wallet (derived)
   └─ monthly_cashflow    → agregat pemasukan/pengeluaran per bulan
```

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "id"
    AUTH_USERS ||--o{ WALLETS : "user_id"
    AUTH_USERS ||--o{ TRANSACTIONS : "user_id"
    AUTH_USERS ||--o{ CATEGORIES : "user_id (custom)"
    CATEGORIES ||--o{ TRANSACTIONS : "category_id"
    WALLETS ||--o{ TRANSACTIONS : "wallet_id"

    PROFILES {
        uuid id PK
        text full_name
        char currency
    }
    WALLETS {
        uuid id PK
        uuid user_id FK
        text name
        wallet_type type
        wallet_purpose purpose
        numeric opening_balance
    }
    CATEGORIES {
        uuid id PK
        uuid user_id FK
        category_kind kind
        text name
        boolean is_system
    }
    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        transaction_type type
        numeric amount
        timestamptz occurred_at
        uuid category_id FK
        uuid wallet_id FK
        text note
    }
```

---

## 2. Enum

| Enum | Nilai |
|------|-------|
| `category_kind` | `income`, `expense` |
| `transaction_type` | `income`, `expense` |
| `wallet_type` | `cash`, `bank`, `e_wallet`, `other` |
| `wallet_purpose` | `operational`, `emergency`, `savings`, `investment` |

---

## 3. Kamus Tabel

### `public.profiles`

| Kolom | Tipe | Default | Keterangan |
|-------|------|---------|------------|
| `id` | `uuid` | — | PK, FK ke `auth.users(id)` |
| `full_name` | `text` | `''` | Nama tampilan |
| `currency` | `char(3)` | `IDR` | Mata uang |
| `created_at`, `updated_at` | `timestamptz` | `now()` | Audit |

### `public.categories`

| Kolom | Tipe | Default | Keterangan |
|-------|------|---------|------------|
| `id` | `uuid` | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | `NULL` | NULL = kategori sistem |
| `kind` | `category_kind` | — | `income` / `expense` |
| `name` | `text` | — | Contoh: `makan minum` |
| `is_system` | `boolean` | `false` | Kategori bawaan tidak bisa diedit user |
| `created_at` | `timestamptz` | `now()` | Audit |

Unique: `(COALESCE(user_id, '000…000'), kind, lower(name))`.

Kategori sistem yang di-seed:

- Expense: `Kebutuhan pribadi`, `kesehatan`, `makan minum`, `transportasi`, `lain lain`
- Income: `gaji`, `penghasilan tambahan`, `lain-lain`

> Catatan: `"lain lain"` (expense) dan `"lain-lain"` (income) sengaja berbeda sesuai spesifikasi.

### `public.wallets`

| Kolom | Tipe | Default | Keterangan |
|-------|------|---------|------------|
| `id` | `uuid` | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | `auth.uid()` | FK ke auth users |
| `name` | `text` | — | Contoh: `Rekening BCA` |
| `type` | `wallet_type` | `cash` | Sumber dana |
| `purpose` | `wallet_purpose` | `operational` | Dipakai ringkasan & health score |
| `opening_balance` | `numeric(15,2)` | `0` | Saldo awal, dapat diedit |
| `created_at`, `updated_at` | `timestamptz` | `now()` | Audit |

Default wallet yang dibuat otomatis saat user signup:

| Nama | type | purpose |
|------|------|---------|
| Dompet Tunai | `cash` | `operational` |
| Rekening BCA | `bank` | `operational` |
| Dana Darurat | `bank` | `emergency` |
| Tabungan | `bank` | `savings` |
| Investasi | `other` | `investment` |

### `public.transactions`

| Kolom | Tipe | Default | Keterangan |
|-------|------|---------|------------|
| `id` | `uuid` | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | `auth.uid()` | FK ke auth users |
| `type` | `transaction_type` | — | Arah arus kas |
| `amount` | `numeric(15,2)` | — | Selalu `> 0` |
| `occurred_at` | `timestamptz` | `now()` | Waktu pencatatan (dd/mm/yyyy + jam) |
| `category_id` | `uuid` | — | FK ke categories |
| `wallet_id` | `uuid` | — | FK ke wallets |
| `note` | `text` | `NULL` | Catatan opsional, ≤ 500 char |
| `created_at`, `updated_at` | `timestamptz` | `now()` | Audit |

Constraint via trigger `validate_transaction()`:

- `categories.kind` harus sama dengan `transactions.type`.
- `categories` harus sistem atau milik `user_id` yang sama.
- `wallets.user_id` harus sama dengan `user_id` transaksi.

---

## 4. View

### `public.wallet_balances`

```sql
saldo = opening_balance
      + SUM(CASE WHEN type = 'income'  THEN amount END)
      - SUM(CASE WHEN type = 'expense' THEN amount END)
-- hanya transaksi dengan occurred_at <= now()
```

Dibuat dengan `security_invoker = true` agar RLS tetap berlaku.

### `public.monthly_cashflow`

```sql
SELECT
  user_id,
  date_trunc('month', occurred_at)::date AS month,
  SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS income,
  SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
FROM transactions
GROUP BY 1, 2;
```

---

## 5. Row Level Security

| Tabel | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| `profiles` | `id = auth.uid()` | via trigger | `id = auth.uid()` | via cascade |
| `categories` | `user_id IS NULL OR user_id = auth.uid()` | `user_id = auth.uid()` & bukan sistem | custom milik sendiri | custom milik sendiri |
| `wallets` | `user_id = auth.uid()` | `user_id = auth.uid()` | milik sendiri | milik sendiri |
| `transactions` | `user_id = auth.uid()` | `user_id = auth.uid()` | milik sendiri | milik sendiri |

Semua tabel menggunakan `ENABLE ROW LEVEL SECURITY` (tanpa `FORCE`) agar trigger `security definer` tetap dapat membuat profil/wallet default untuk user baru. Service role Supabase tetap bypass RLS.

---

## 6. Indeks

```text
transactions(user_id, occurred_at DESC)
transactions(user_id, type, occurred_at DESC)
transactions(user_id, category_id)
transactions(user_id, wallet_id)
wallets(user_id)
categories(kind, name)
categories(user_id) WHERE user_id IS NOT NULL
```

---

## 7. Seed Data

File: `supabase/seed.sql`

- 1 user demo: `demo@anvora.id` / `Demo12345!`
- 5 wallet dengan saldo awal berbeda-beda.
- 6 bulan transaksi:
  - gaji bulanan `Rp 14.000.000,-`
  - penghasilan tambahan pada bulan tertentu
  - 6 kategori pengeluaran dengan nominal bervariasi
- Semua baris transaksi seed diberi prefix catatan `[seed]` agar bisa dihapus/diulang dengan aman.

---

## 8. Format Penyimpanan vs Tampilan

| Kebutuhan | Penyimpanan | Tampilan |
|-----------|-------------|----------|
| Uang | `numeric(15,2)` | `Rp 9.000.000,-` |
| Waktu | `timestamptz` | `24/11/2026 07:30` (Asia/Jakarta) |
| Input waktu | `datetime-local` | dikonversi ke ISO saat submit |

Fungsi terkait ada di `src/lib/format.ts`:

- `formatRupiah(value)`
- `parseRupiah(input)`
- `formatDateTime(iso)`
- `toDateTimeLocal(iso)`

---

## 9. Catatan Migrasi

- `supabase/migrations/0001_init.sql` aman dijalankan berulang (`if not exists` / `drop policy if exists`).
- Trigger `on_auth_user_created` membuat profile + 5 wallet secara otomatis.
- Jika demo user sudah ada sebelum migrasi, migration melakukan backfill profile/wallet berdasarkan `auth.users`.
- Jalankan seed **setelah** migrasi.
