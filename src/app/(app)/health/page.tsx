'use client'

import { formatRupiah } from '@/lib/format'
import HealthScoreCard from '@/components/HealthScoreCard'
import { useFinanceData } from '@/lib/use-finance-data'

export default function HealthPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) return <div className="card">Memuat data…</div>

  const { summary, health, goalProgress, budgetUsage, debtProgress } = data
  const savingsRate = summary.incomeThisMonth > 0
    ? ((summary.incomeThisMonth - summary.expenseThisMonth) / summary.incomeThisMonth) * 100
    : 0
  const activeBudgets = budgetUsage.filter((item) => item.percent >= 75).length
  const activeGoals = goalProgress.filter((item) => !item.completed_at).length
  const unpaidDebts = debtProgress.filter((item) => item.status !== 'lunas').length

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Kesehatan Keuangan</h1>
          <p>Evaluasi kondisi keuangan berbasis data transaksi, anggaran, dan target Anda.</p>
        </div>
      </div>

      <HealthScoreCard health={health} />

      <div className="grid stats">
        <div className="card stat-card">
          <div className="stat-label">Rasio tabung bulan ini</div>
          <div className="stat-value">{savingsRate.toFixed(1)}%</div>
          <div className="stat-hint">Target minimal 20% dari pemasukan</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Dana darurat</div>
          <div className="stat-value">{formatRupiah(summary.emergencyFund)}</div>
          <div className="stat-hint">Ideal 6× pemasukan bulanan rata-rata</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Anggaran perlu perhatian</div>
          <div className="stat-value">{activeBudgets}</div>
          <div className="stat-hint">Kategori dengan pemakaian ≥ 75%</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Target & kewajiban aktif</div>
          <div className="stat-value">{activeGoals + unpaidDebts}</div>
          <div className="stat-hint">{activeGoals} target tabungan · {unpaidDebts} utang/piutang belum lunas</div>
        </div>
      </div>

      <section className="card">
        <h2 className="section-title">Langkah Perbaikan</h2>
        <div className="stack">
          {savingsRate < 20 && <div className="alert warn">Tingkatkan rasio tabung ke minimal 20% dengan meninjau pengeluaran kategori terbesar.</div>}
          {activeBudgets > 0 && <div className="alert warn">{activeBudgets} anggaran sudah mencapai ambang peringatan. Kurangi transaksi pada kategori tersebut atau sesuaikan anggaran.</div>}
          {unpaidDebts > 0 && <div className="alert info">{unpaidDebts} utang/piutang masih aktif. Prioritaskan pelunasan sesuai jatuh tempo.</div>}
          {activeGoals > 0 && <div className="alert info">{activeGoals} target tabungan masih berjalan. Tambahkan dana secara berkala agar tercapai tepat waktu.</div>}
          {savingsRate >= 20 && activeBudgets === 0 && unpaidDebts === 0 && <div className="alert success">Kondisi keuangan Anda stabil. Pertahankan kebiasaan mencatat dan meninjau laporan secara rutin.</div>}
        </div>
      </section>
    </>
  )
}
