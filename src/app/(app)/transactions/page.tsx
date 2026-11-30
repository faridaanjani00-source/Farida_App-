'use client'

import Link from 'next/link'
import TransactionTable from '@/components/TransactionTable'
import { formatRupiah } from '@/lib/format'
import { useFinanceData } from '@/lib/use-finance-data'

export default function TransactionsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) return <div className="card">Memuat data…</div>

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Transaksi</h1>
          <p>Pusat pencatatan pemasukan dan pengeluaran harian Anda.</p>
        </div>
        <div className="actions">
          <Link className="button secondary" href="/recurring">Transaksi Berulang</Link>
          <Link className="button secondary" href="/income">Tambah Pemasukan</Link>
          <Link className="button" href="/expense">Tambah Pengeluaran</Link>
        </div>
      </header>

      <div className="grid stats">
        <div className="card stat-card">
          <div className="stat-label">Total transaksi</div>
          <div className="stat-value">{data.transactions.length}</div>
          <div className="stat-hint">Pemasukan dan pengeluaran</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Pemasukan bulan ini</div>
          <div className="stat-value success-text">{formatRupiah(data.summary.incomeThisMonth)}</div>
          <div className="stat-hint">Lihat detail di halaman Pemasukan</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Pengeluaran bulan ini</div>
          <div className="stat-value danger-text">{formatRupiah(data.summary.expenseThisMonth)}</div>
          <div className="stat-hint">Lihat detail di halaman Pengeluaran</div>
        </div>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Semua transaksi terbaru</h2>
          <Link className="stat-hint" href="/history">Lihat riwayat lengkap →</Link>
        </div>
        <TransactionTable transactions={data.transactions.slice(0, 20)} />
      </section>
    </>
  )
}
