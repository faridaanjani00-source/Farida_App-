# PRD — Aplikasi Pencatatan Keuangan Personal

**Project Requirement Details**  
Versi: 1.0 · Tanggal: 24 November 2026 · Status: Ready for implementation

---

## 1. Ringkasan Produk

Aplikasi berbasis web untuk mencatat **pemasukan** dan **pengeluaran** personal, dengan fokus pada visibilitas arus kas, kesehatan keuangan, dan progres target dana darurat → tabungan → investasi.

Stack:

- **Frontend/Backend:** Next.js (App Router, TypeScript, Server Components)
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth + Row Level Security)
- **Chart:** Recharts
- **Format uang:** `Rp 9.000.000,-`
- **Format tanggal:** `dd/mm/yyyy` + jam (`HH:mm`), disimpan sebagai `timestamptz`

Demo login:

- Email: `demo@anvora.id`
- Password: `Demo12345!`

---

## 2. Tujuan & Persona

### Tujuan

1. Mencatat setiap transaksi dengan cepat dan konsisten.
2. Mengetahui ke mana uang pergi melalui distribusi pengeluaran.
3. Menilai kesehatan keuangan lewat **Kesehatan Keuangan**.
4. Memantau progres dana darurat (3–6× pemasukan bulanan), tabungan (24× pemasukan bulanan), lalu investasi.
5. Menyediakan ringkasan saldo dan 10 transaksi terakhir di satu layar.

### Persona utama

- Karyawan / freelancer Indonesia dengan 1–3 rekening/dompet.
- Nyaman menggunakan format Rupiah Indonesia.
- ingin melihat kondisi keuangan tanpa spreadsheet.

---

## 3. Scope

### In scope (v1)

| No | Fitur | Deskripsi |
|----|-------|-----------|
| 1 | Login & logout | Email + password via Supabase Auth. Semua halaman data dilindungi. |
| 2 | Manajemen sumber dana | Dompet tunai, rekening/bank, e-wallet; nama, jenis, tujuan, saldo awal dapat diedit. |
| 3 | Transaksi pengeluaran | Tanggal + jam, kategori, nominal, sumber dana, catatan opsional. |
| 4 | Transaksi pemasukan | Tanggal + jam, kategori, nominal, sumber dana, catatan opsional. |
| 5 | Daftar & hapus transaksi | 10 transaksi terakhir di ringkasan; daftar lengkap per menu. |
| 6 | Analisis & grafik | Bar chart arus kas 12 bulan, pie chart distribusi pengeluaran, health score. |
| 7 | Ringkasan | Total saldo, pemasukan bulan ini, pengeluaran bulan ini, dana darurat, tabungan, 10 transaksi terakhir. |

### Out of scope (v1)

- Transfer antar-dompet (dibutuhkan di v1.1).
- Budget per kategori dan notifikasi.
- Import CSV / sinkronisasi bank.
- Multi-user sharing / keluarga.
- Pencatatan utang & piutang.

---

## 4. Alur Pengguna

```text
[ /login ]
   ↓ email + password
[ /dashboard (Ringkasan) ]
   ├─→ /transactions  → tambah / hapus PENGELUARAN
   ├─→ /income        → tambah / hapus PEMASUKAN
   ├─→ /analytics     → grafik + financial health score
   ├─→ /wallets       → edit dompet / rekening
   └─→ /logout
```

Middleware menolak akses ke semua route selain `/login` jika belum login, dan mengalihkan user yang sudah login dari `/login` ke `/dashboard`.

---

## 5. Spesifikasi Fitur

### 5.1 Login

- Form email & password.
- Kredensial demo disediakan lewat seed.
- Error ditampilkan inline.
- Setelah berhasil: redirect ke `/dashboard` + `router.refresh()`.

**Acceptance criteria**

- [ ] Guest yang mengakses `/dashboard` di-redirect ke `/login`.
- [ ] User login bisa mengakses semua menu.
- [ ] Logout menghapus session Supabase dan kembali ke `/login`.

---

### 5.2 Menu Transaksi — Pengeluaran

Field:

| Field | Tipe | Wajib | Aturan |
|-------|------|-------|--------|
| Tanggal & jam | `datetime-local` | Ya | Disimpan sebagai `timestamptz`; tampil `dd/mm/yyyy HH:mm` (Asia/Jakarta) |
| Nominal | Rupiah | Ya | `Rp 9.000.000,-`; parser menerima `9000000`, `9.000.000`, `Rp 9.000.000,-` |
| Kategori | Select | Ya | Kebutuhan pribadi, kesehatan, makan minum, transportasi, lain lain |
| Sumber dana | Select | Ya | Dompet / rekening / e-wallet milik user |
| Catatan | Textarea | Tidak | Maks. 500 karakter |

Kategori default disimpan di tabel `categories` dengan `is_system = true` agar bisa dipakai semua user.

---

### 5.3 Menu Pemasukan

Sama seperti pengeluaran, dengan kategori:

- Gaji
- Penghasilan tambahan
- Lain-lain

---

### 5.4 Menu Analisis & Grafik

#### a. Kesehatan Keuangan (0–100)

Bobot:

| Komponen | Bobot | Rumus |
|----------|-------|-------|
| Dana darurat | 35 | `min(dana_darurat / (6 × rata_rata_pemasukan_bulanan), 1) × 35` |
| Tabungan | 25 | `min(tabungan / (24 × rata_rata_pemasukan_bulanan), 1) × 25` |
| Arus kas positif | 25 | `savings_rate = (pemasukan - pengeluaran) / pemasukan`; 0 jika negatif, 25 jika ≥ 20% |
| Investasi | 15 | `15 × progres_tabungan × min(investasi / (6 × pemasukan), 1)` |

`rata_rata_pemasukan_bulanan` dihitung dari **6 bulan lengkap terakhir** (tidak termasuk bulan berjalan). Jika belum ada data, fallback ke pemasukan bulan berjalan, lalu ke `1` agar tidak dibagi nol.

Kategori skor:

| Skor | Status | Warna |
|------|--------|-------|
| 80–100 | Sangat sehat | Hijau |
| 60–79 | Sehat | Biru |
| 40–59 | Cukup | Kuning |
| 0–39 | Perlu perbaikan | Merah |

Rekomendasi otomatis (prioritas):

1. Jika dana darurat < 3× pemasukan → "Prioritaskan dana darurat hingga 3× pemasukan bulanan."
2. Jika 3× ≤ dana darurat < 6× → "Perkuat dana darurat ke 6× pemasukan bulanan."
3. Jika tabungan < 24× → "Setelah dana darurat terpenuhi, target berikutnya adalah tabungan 24× pemasukan."
4. Jika tabungan ≥ 24× dan investasi < 6× → "Tabungan tercapai. Mulai alokasi investasi bertahap."
5. Jika semua tercapai → "Pertahankan arus kas positif dan evaluasi tiap bulan."

#### b. Bar Chart — Arus Kas 12 Bulan

- Sumbu X: 12 bulan terakhir (label `Jan`, `Feb`, ...).
- Dua bar per bulan: **Pemasukan** dan **Pengeluaran**.
- Tooltip memakai format Rupiah.

#### c. Pie Chart — Distribusi Pengeluaran

- Aggregasi `SUM(amount)` per kategori untuk transaksi expense pada rentang 12 bulan.
- Menampilkan nominal + persentase.
- Kategori dengan nilai 0 tidak ditampilkan.

---

### 5.5 Menu Ringkasan

Kartu:

1. Total saldo (semua dompet/rekening).
2. Pemasukan bulan ini.
3. Pengeluaran bulan ini.
4. Dana darurat (saldo wallet `purpose = emergency`) + target `3–6× pemasukan`.
5. Dana tabungan (saldo wallet `purpose = savings`) + target `24× pemasukan`.

Tabel: **10 transaksi terakhir** (gabungan pemasukan & pengeluaran), diurutkan dari waktu terbaru.

---

### 5.6 Manajemen Sumber Dana

- Daftar wallet milik user.
- Field yang bisa diedit: nama, jenis (`cash` / `bank` / `e_wallet` / `other`), tujuan (`operational` / `emergency` / `savings` / `investment`), saldo awal.
- Saldo dihitung, bukan disimpan:

```text
saldo_wallet = opening_balance + SUM(pemasukan) - SUM(pengeluaran)
```

Artinya mengubah/edit transaksi otomatis mengubah saldo. Mengubah `opening_balance` akan menyesuaikan saldo (diberi peringatan di UI).

---

## 6. Aturan Data & Format

| Aturan | Detail |
|--------|--------|
| Mata uang | IDR, ditampilkan `Rp 9.000.000,-` (tanpa desimal) |
| Penyimpanan nominal | `numeric(15,2)`, selalu positif; tipe transaksi yang menentukan arah |
| Waktu | `timestamptz`, ditampilkan di timezone `Asia/Jakarta` dengan format `dd/mm/yyyy HH:mm` |
| Input datetime | `datetime-local`, dikirim sebagai ISO string |
| Urutan transaksi | `occurred_at DESC`, lalu `created_at DESC` |
| Isolasi data | Row Level Security: user hanya melihat/mengubah `user_id`-nya sendiri; kategori sistem bisa dibaca semua user |
| Validasi | Kategori harus sesuai `type`; wallet harus milik user yang sama |

---

## 7. Struktur Halaman

```text
src/app/
├─ login/page.tsx
├─ auth/sign-out/route.ts
├─ (app)/
│  ├─ layout.tsx
│  ├─ dashboard/page.tsx        # Ringkasan
│  ├─ transactions/page.tsx     # Pengeluaran
│  ├─ income/page.tsx           # Pemasukan
│  ├─ analytics/page.tsx        # Grafik + skor
│  └─ wallets/page.tsx          # Edit sumber dana
```

---

## 8. Non-Functional Requirements

- Responsif: mobile ≥ 360px, tablet, desktop.
- Bahasa UI: Bahasa Indonesia.
- Semua query dilindungi RLS; tidak ada klien yang boleh bypass `user_id`.
- Tidak menyimpan saldo turunan agar tidak terjadi drift.
- Waktu tampil konsisten di `Asia/Jakarta` terlepas dari timezone browser.
- Chart memiliki empty state.

---

## 9. Acceptance Criteria Keseluruhan

- [ ] Login demo berhasil dan middleware melindungi route.
- [ ] Seed menghasilkan 5 wallet tujuan + 6 bulan transaksi.
- [ ] Form pengeluaran & pemasukan bisa menambah dan menghapus transaksi.
- [ ] Nominal tampil sebagai `Rp 9.000.000,-`.
- [ ] Tanggal tampil `dd/mm/yyyy HH:mm`.
- [ ] Bar chart 12 bulan menampilkan dua seri.
- [ ] Pie chart menampilkan persentase per kategori.
- [ ] Health score beserta rekomendasi muncul.
- [ ] Ringkasan menampilkan 5 kartu + 10 transaksi terakhir.
- [ ] Wallet bisa diedit dan saldo berubah sesuai transaksi.

---

## 10. Roadmap Singkat

| Versi | Fitur |
|-------|-------|
| v1.1 | Transfer antar-wallet, edit transaksi |
| v1.2 | Budget bulanan per kategori + alert |
| v1.3 | Import CSV, ekspor PDF |
| v2.0 | Multi-akun keluarga, sinkronisasi bank |
