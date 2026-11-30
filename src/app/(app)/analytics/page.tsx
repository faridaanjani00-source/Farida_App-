'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import CashflowChart from '@/components/charts/CashflowChart'
import SpendingPieChart from '@/components/charts/SpendingPieChart'
import { formatRupiah, monthKey, monthLabel } from '@/lib/format'
import { getReportRows } from '@/lib/selectors'
import type { ReportPeriod } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

const periodLabels: Record<ReportPeriod, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
}

export default function AnalyticsPage() {
  const { data, loading } = useFinanceData()
  const [period, setPeriod] = useState<ReportPeriod>('monthly')

  const rows = useMemo(() => (data ? getReportRows(data.transactions, period, 12) : []), [data, period])

  if (loading || !data) return <div className="card">Memuat data…</div>

  const { series, breakdown, summary, insights } = data
  const totalExpense = breakdown.reduce((acc, item) => acc + item.value, 0)
  const topCategory = breakdown[0]
  const current = monthKey(new Date())
  const previousDate = new Date()
  previousDate.setMonth(previousDate.getMonth() - 1)
  const previous = monthKey(previousDate)
  const currentSeries = series.find((item) => item.key === current)
  const previousSeries = series.find((item) => item.key === previous)
  const expenseNow = currentSeries?.expense ?? 0
  const expenseBefore = previousSeries?.expense ?? 0
  const change = expenseBefore > 0 ? ((expenseNow - expenseBefore) / expenseBefore) * 100 : 0
  const savingsRate = summary.incomeThisMonth > 0
    ? ((summary.incomeThisMonth - summary.expenseThisMonth) / summary.incomeThisMonth) * 100
    : 0
  const comparison = [
    { name: 'Bulan lalu', pemasukan: previousSeries?.income ?? 0, pengeluaran: expenseBefore },
    { name: 'Bulan ini', pemasukan: summary.incomeThisMonth, pengeluaran: expenseNow },
  ]

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Analisis & Grafik</h1>
          <p>Pusat evaluasi keuangan berdasarkan transaksi aktual Anda.</p>
        </div>
        <select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)} aria-label="Filter periode analisis">
          {(Object.keys(periodLabels) as ReportPeriod[]).map((key) => <option key={key} value={key}>{periodLabels[key]}</option>)}
        </select>
      </header>

      <div className="grid stats">
        <div className="card stat-card"><div className="stat-label">Total pengeluaran 12 bulan</div><div className="stat-value danger-text">{formatRupiah(totalExpense)}</div></div>
        <div className="card stat-card"><div className="stat-label">Kategori terbesar</div><div className="stat-value">{topCategory?.name ?? '—'}</div><div className="stat-hint">{topCategory ? `${topCategory.percent.toFixed(1)}% · ${formatRupiah(topCategory.value)}` : 'Belum ada data'}</div></div>
        <div className="card stat-card"><div className="stat-label">Persentase tabungan</div><div className="stat-value">{savingsRate.toFixed(1)}%</div><div className="stat-hint">Target minimal 20% dari pemasukan</div></div>
        <div className="card stat-card"><div className="stat-label">Perubahan pengeluaran</div><div className={`stat-value ${change > 10 ? 'danger-text' : change <= 0 ? 'success-text' : ''}`}>{expenseBefore > 0 ? `${change >= 0 ? '+' : ''}${change.toFixed(1)}%` : '—'}</div><div className="stat-hint">Dibanding bulan lalu</div></div>
      </div>

      <div className="chart-grid">
        <section className="card">
          <div className="section-title">
            <h2>Perkembangan Arus Kas</h2>
            <span className="badge soft">12 bulan</span>
          </div>
          <CashflowChart data={series} />
        </section>
        <section className="card">
          <h2 className="section-title">Distribusi Pengeluaran per Kategori</h2>
          <SpendingPieChart data={breakdown} />
        </section>
      </div>

      <div className="chart-grid">
        <section className="card">
          <h2 className="section-title">Perbandingan Bulan Ini vs Sebelumnya</h2>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={comparison} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(value: number) => `${Math.round(value / 1_000_000)}jt`} />
                <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                <Legend />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="var(--success)" radius={[5, 5, 0, 0]} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="var(--danger)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="section-title">Rekap {periodLabels[period]}</h2>
          <div className="table-wrap table-scroll">
            <table>
              <thead><tr><th>Periode</th><th className="right">Pemasukan</th><th className="right">Pengeluaran</th><th className="right">Bersih</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td>{period === 'monthly' ? monthLabel(row.key) : row.label}</td>
                    <td className="right success-text">{formatRupiah(row.income)}</td>
                    <td className="right danger-text">{formatRupiah(row.expense)}</td>
                    <td className="right">{formatRupiah(row.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className="empty-state">Belum ada transaksi pada periode ini.</div>}
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="section-title">Insight & Rekomendasi</h2>
        <div className="grid two">
          {insights.map((item) => (
            <div className={`mini-card insight ${item.tone}`} key={item.label}>
              <span className="stat-label">{item.label}</span>
              <strong className="block">{item.value}</strong>
              <div className="stat-hint">{item.detail}</div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
