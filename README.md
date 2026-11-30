# Anvora — Smart Personal Finance

Aplikasi pencatatan keuangan personal yang dikembangkan dari proyek FinTrack yang sudah ada. Anvora menyediakan dashboard, transaksi, perencanaan keuangan, analisis, laporan, dan pengelolaan data dalam satu aplikasi yang responsif.

> **Status saat ini: MODE LOKAL.** Kunci Supabase di `.env.local` ditolak server (`401 Invalid API key`), sehingga seluruh halaman aktif memakai `localStorage` browser. Kode Supabase tetap disimpan di `src/lib/supabase/` sebagai referensi. Data awal sengaja kosong untuk transaksi; kategori dan sumber dana sudah tersedia agar aplikasi bisa langsung dipakai.

---

## 1. Fitur Utama

- **Dashboard**: total saldo, pemasukan/pengeluaran bulan ini, sisa anggaran, grafik arus kas, grafik kategori, tagihan terdekat, progress target tabungan, anggaran bulanan, dan Kesehatan Keuangan.
- **Transaksi**: pemasukan dan pengeluaran dengan validasi nominal/tanggal, kategori, sumber dana, dan pencegahan duplikasi.
- **Perencanaan**: anggaran bulanan per kategori dengan peringatan 75%/90%/100%/lebih, target tabungan dengan riwayat setoran, transfer antar sumber dana, tagihan & pengingat, utang & piutang bertahap, serta kalender keuangan.
- **Analisis & Grafik**: ringkasan, perkembangan arus kas, kategori terbesar, perbandingan bulan ini vs bulan lalu, persentase tabungan, pola pengeluaran, dan rekomendasi penghematan dari data aktual. Filter harian/mingguan/bulanan/tahunan.
- **Laporan Keuangan**: rekap pemasukan/pengeluaran, kategori, sumber dana, perkembangan saldo, grafik perbandingan, tabel detail, ekspor PDF dan Excel.
- **Transaksi Berulang**: harian/mingguan/bulanan/tahunan dengan aktif/jeda, riwayat hasil, dan pencegahan duplikasi per periode.
- **Riwayat Transaksi**: pencarian, filter tanggal/kategori/jenis/sumber dana, urutan terbaru/terlama, detail, edit/hapus dengan konfirmasi, dan pagination.
- **Pengelolaan data**: sumber dana, kategori transaksi, pengaturan, profil, notifikasi, backup/restore, dan reset data.
- **Sidebar responsif** dengan grup menu sesuai alur kerja Anvora, dapat diperkecil di desktop dan berubah menjadi drawer di mobile.

### Aturan keuangan

- Pemasukan menambah saldo; pengeluaran mengurangi saldo.
- Transfer hanya mengubah dua saldo dan **tidak** masuk laporan pemasukan/pengeluaran.
- Setoran target tabungan memindahkan dana dari sumber dana dan tidak dihitung sebagai pengeluaran.
- Pembayaran tagihan membuat tepat satu transaksi pengeluaran; pembatalan menghapus transaksi terkait.
- Pembayaran utang/piutang langsung menyesuaikan saldo sumber dana tanpa double count.
- Perubahan atau penghapusan transaksi langsung memperbarui saldo, anggaran, analisis, dan laporan.
- Setiap operasi multi-langkah ditulis sebagai satu objek data atomik di `localStorage`.

---

## 2. Menjalankan aplikasi

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Sistem akan mengarahkan ke `/login`.

### Akun demo

| Email | Password |
|-------|----------|
| `demo@anvora.id` | `Demo12345!` |

Email demo lama `demo@fintrack.id` juga masih diterima sebagai alias.

Tab **Buat Akun** membuat akun lokal baru dengan data terpisah. Setelah berhasil dibuat, aplikasi **tidak langsung masuk**: pengguna diminta masuk memakai email dan kata sandi yang didaftarkan. Karena berjalan dalam mode lokal, email verifikasi sungguhan belum dapat dikirim; notifikasi pembuatan akun tersimpan di menu **Notifikasi** setelah login.

Script lain:

```bash
npm run typecheck
npm run build
npm start
```

Node.js/NPM tersedia di `C:\Program Files\nodejs`. Jalankan dengan path lengkap jika `npm` belum ada di PATH:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' run dev
```

---

## 3. Penyimpanan data

Data aktif tersimpan di browser dengan kunci:

- `anvora.db.v1` — snapshot akun yang sedang aktif.
- `anvora.db.v1:<email>` — data per pengguna, sehingga akun baru tidak menimpa akun lain.
- `anvora.session.v1` — sesi login.
- Cookie `anvora_session` — proteksi route via middleware.

Data lama dengan kunci `fintrack.db.v2` / `fintrack.db.v1` otomatis dimigrasikan saat dibuka. Semua transaksi tetap kosong pada kondisi awal; gunakan menu Pengeluaran atau Pemasukan untuk mengisi.

Backup dan restore tersedia di **Pengaturan**. Ekspor PDF dan Excel tersedia di **Laporan Keuangan**.

---

## 4. Supabase (opsional, belum aktif)

Kredensial Supabase saat ini tidak valid, jadi tidak dipakai halaman aktif. Untuk mengaktifkan kembali:

1. Perbarui `.env.local` dengan URL dan kunci publishable/anon yang valid.
2. Jalankan `supabase/query.sql` atau `supabase/migrations/0001_init.sql` + `supabase/seed.sql`.
3. Hubungkan kembali implementasi di `src/lib/supabase/` sesuai kebutuhan.

Dokumen pendukung:

- [PRD](docs/PRD.md)
- [Rancangan Database](docs/DATABASE.md)

---

## 5. Struktur proyek (ringkas)

```text
src/
  app/
    (app)/
      dashboard/       # Ringkasan utama
      transactions/    # Pusat transaksi
      income/          # Pemasukan
      expense/         # Pengeluaran
      transfers/       # Transfer dana
      history/         # Riwayat lengkap
      budgets/         # Anggaran bulanan
      goals/           # Target tabungan
      bills/           # Tagihan & pengingat
      debts/           # Utang & piutang
      calendar/        # Kalender keuangan
      analytics/       # Analisis & grafik
      health/          # Kesehatan keuangan
      reports/         # Laporan + ekspor
      recurring/       # Transaksi berulang
      wallets/ categories/ settings/ profile/ notifications/
    login/
  components/          # AppShell, NavLinks, form, tabel, chart
  lib/
    local-store.ts     # Satu sumber kebenaran data + validasi
    selectors.ts       # Turunan data: anggaran, target, kalender, insight, laporan
    finance.ts         # Saldo, ringkasan, health score
    export.ts          # PDF & Excel tanpa dependency baru
    use-finance-data.ts
```

---

## 6. Format

- Uang: `Rp 9.000.000,-`
- Waktu: `dd/mm/yyyy HH:mm` (Asia/Jakarta), disimpan sebagai ISO UTC.

---

## 7. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Redirect ke `/login` terus | Buka `/login`, masuk lagi dengan akun demo. Cookie aktif adalah `anvora_session`. |
| Login demo gagal | Keluar dulu, lalu masuk dengan `demo@anvora.id` / `Demo12345!` (atau email demo lama `demo@fintrack.id`). Jika masih gagal, hapus `anvora.session.v1` dari Local Storage, muat ulang, lalu coba lagi. |
| Tidak ada transaksi | Memang disengaja. Tambahkan lewat menu Pemasukan atau Pengeluaran. |
| Grafik kosong | Grafik muncul setelah transaksi pertama ditambahkan. |
| Aset `_next/static/*` 404 | Hentikan server lama, lalu jalankan ulang `npm run dev`. |
| Ingin data awal bersih | Buka **Pengaturan → Reset Data**. |

Status verifikasi: `npm run typecheck` lolos setelah implementasi Anvora. Pengujian UI lanjutan memerlukan dev server aktif.
