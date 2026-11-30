'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatRupiah, toDateTimeLocal } from '@/lib/format'
import { downloadExcel, downloadPdf } from '@/lib/export'
import { getCategoryReport, getReportRows, getWalletReport } from '@/lib/selectors'
import type { ReportPeriod } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

const periodLabels: Record<ReportPeriod, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
}

export default function ReportsPage() {
  const { data, loading } = useFinanceData()
  const [period, setPeriod] = useState<ReportPeriod>('monthly')
  const [range, setRange] = useState('12')
  const [type, setType] = useState('')

  const filtered = useMemo(() => {
    if (!data) return []
    return data.transactions.filter((tx) => !type || tx.type === type)
  }, [data, type])

  if (loading || !data) return <div className="card">Memuat data…</div>

  const limit = Number(range)
  const rows = getReportRows(filtered, period, limit)
  const categories = getCategoryReport(filtered)
  const wallets = getWalletReport(filtered, data.wallets)
  const totalIncome = filtered.filter((tx) => tx.type === 'income').reduce((acc, tx) => acc + Number(tx.amount), 0)
  const totalExpense = filtered.filter((tx) => tx.type === 'expense').reduce((acc, tx) => acc + Number(tx.amount), 0)
  const balanceTrail = [...data.transactions]
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    .reduce<{ date: string; balance: number }[]>((acc, tx) => {
      const previous = acc[acc.length - 1]?.balance ?? 0
      const delta = tx.type === 'income' ? Number(tx.amount) : -Number(tx.amount)
      acc.push({ date: tx.occurred_at.slice(0, 10), balance: previous + delta })
      return acc
    }, [])
  const latestBalance = balanceTrail[balanceTrail.length - 1]?.balance ?? 0

  const exportPdf = () => {
    downloadPdf(`laporan-anvora-${period}.pdf`, `Laporan Keuangan Anvora (${periodLabels[period]})`, [
      { text: 'Anvora - Smart Personal Finance', size: 16, bold: true },
      { text: `Dibuat: ${new Date().toLocaleString('id-ID')}`, size: 9 },
      { text: `Periode: ${periodLabels[period]} (${limit} periode terakhir)`, size: 9 },
      { text: ' ' },
      { text: `Total pemasukan: ${formatRupiah(totalIncome)}`, bold: true },
      { text: `Total pengeluaran: ${formatRupiah(totalExpense)}`, bold: true },
      { text: `Arus kas bersih: ${formatRupiah(totalIncome - totalExpense)}`, bold: true },
      { text: ' ' },
      { text: 'REKAP PER PERIODE', bold: true },
      ...rows.map((row) => ({ text: `${row.label} | Masuk ${formatRupiah(row.income)} | Keluar ${formatRupiah(row.expense)} | Bersih ${formatRupiah(row.net)} | ${row.count} transaksi` })),
      { text: ' ' },
      { text: 'PENGELUARAN PER KATEGORI', bold: true },
      ...categories.map((item) => ({ text: `${item.name}: ${formatRupiah(item.value)}` })),
      { text: ' ' },
      { text: 'RINCIAN TRANSAKSI', bold: true },
      ...filtered.slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).map((tx) => ({
        text: `${toDateTimeLocal(tx.occurred_at)} | ${tx.type === 'income' ? 'Masuk' : 'Keluar'} | ${tx.categories?.name ?? '-'} | ${tx.wallets?.name ?? '-'} | ${formatRupiah(tx.amount)} | ${tx.note ?? '-'}`,
      })),
    ])
  }

  const exportExcel = () => {
    downloadExcel(
      `laporan-anvora-${period}.xls`,
      `Laporan Keuangan Anvora (${periodLabels[period]})`,
      ['Periode', 'Pemasukan', 'Pengeluaran', 'Arus kas bersih', 'Jumlah transaksi'],
      rows.map((row) => [row.label, row.income, row.expense, row.net, row.count]),
    )
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Laporan Keuangan</h1>
          <p>Rekap pemasukan, pengeluaran, kategori, sumber dana, dan perkembangan saldo.</p>
        </div>
        <div className="actions">
          <button className="button secondary" type="button" onClick={exportExcel}>Ekspor Excel</button>
          <button className="button" type="button" onClick={exportPdf}>Ekspor PDF</button>
        </div>
      </div>

      <section className="card">
        <div className="filters">
          <select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)}>
            {(Object.keys(periodLabels) as ReportPeriod[]).map((key) => <option key={key} value={key}>{periodLabels[key]}</option>)}
          </select>
          <select value={range} onChange={(event) => setRange(event.target.value)}>
            <option value="7">7 periode terakhir</option>
            <option value="12">12 periode terakhir</option>
            <option value="24">24 periode terakhir</option>
            <option value="60">60 periode terakhir</option>
          </select>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">Semua jenis transaksi</option>
            <option value="income">Pemasukan saja</option>
            <option value="expense">Pengeluaran saja</option>
          </select>
        </div>
      </section>

      <div className="grid stats">
        <div className="card stat-card">
          <div className="stat-label">Total pemasukan</div>
          <div className="stat-value success-text">{formatRupiah(totalIncome)}</div>
          <div className="stat-hint">{filtered.filter((tx) => tx.type === 'income').length} transaksi</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Total pengeluaran</div>
          <div className="stat-value danger-text">{formatRupiah(totalExpense)}</div>
          <div className="stat-hint">{filtered.filter((tx) => tx.type === 'expense').length} transaksi</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Arus kas bersih</div>
          <div className="stat-value">{formatRupiah(totalIncome - totalExpense)}</div>
          <div className="stat-hint">Pemasukan dikurangi pengeluaran</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Perkembangan saldo</div>
          <div className="stat-value">{formatRupiah(latestBalance)}</div>
          <div className="stat-hint">Total perubahan transaksi (belum termasuk saldo awal)</div>
        </div>
      </div>

      <section className="card">
        <h2 className="section-title">Grafik Perbandingan {periodLabels[period]}</h2>
        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(value: number) => `${Math.round(value / 1_000_000)}jt`} />
              <Tooltip formatter={(value) => formatRupiah(Number(value))} />
              <Legend />
              <Bar dataKey="income" name="Pemasukan" fill="var(--success)" radius={[5, 5, 0, 0]} />
              <Bar dataKey="expense" name="Pengeluaran" fill="var(--danger)" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid two">
        <section className="card">
          <h2 className="section-title">Rekap per Periode</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Periode</th><th className="right">Pemasukan</th><th className="right">Pengeluaran</th><th className="right">Bersih</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td className="right success-text">{formatRupiah(row.income)}</td>
                    <td className="right danger-text">{formatRupiah(row.expense)}</td>
                    <td className="right">{formatRupiah(row.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className="empty-state">Belum ada transaksi pada rentang ini.</div>}
          </div>
        </section>
        <section className="card">
          <h2 className="section-title">Pengeluaran per Kategori</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Kategori</th><th className="right">Nominal</th></tr></thead>
              <tbody>
                {categories.map((item) => <tr key={item.name}><td>{item.name}</td><td className="right">{formatRupiah(item.value)}</td></tr>)}
              </tbody>
            </table>
            {categories.length === 0 && <div className="empty-state">Belum ada pengeluaran.</div>}
          </div>
        </section>
      </div>

      <div className="grid two">
        <section className="card">
          <h2 className="section-title">Ringkasan per Sumber Dana</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Sumber dana</th><th className="right">Masuk</th><th className="right">Keluar</th><th className="right">Saldo</th></tr></thead>
              <tbody>
                {wallets.map((wallet) => (
                  <tr key={wallet.id}>
                    <td>{wallet.name}</td>
                    <td className="right success-text">{formatRupiah(wallet.income)}</td>
                    <td className="right danger-text">{formatRupiah(wallet.expense)}</td>
                    <td className="right">{formatRupiah(wallet.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2 className="section-title">Detail Transaksi</h2>
          <div className="table-wrap table-scroll">
            <table>
              <thead><tr><th>Tanggal</th><th>Keterangan</th><th className="right">Nominal</th></tr></thead>
              <tbody>
                {filtered.slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 50).map((tx) => (
                  <tr key={tx.id}>
                    <td>{toDateTimeLocal(tx.occurred_at).slice(0, 10)}</td>
                    <td>{tx.note || tx.categories?.name}</td>
                    <td className={`right ${tx.type === 'income' ? 'success-text' : 'danger-text'}`}>{tx.type === 'income' ? '+' : '-'}{formatRupiah(tx.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <div className="empty-state">Belum ada transaksi.</div>}
          </div>
          {filtered.length > 50 && <div className="stat-hint">Menampilkan 50 transaksi terbaru. Ekspor untuk melihat semua data.</div>}
        </section>
      </div>
    </>
  )
}
