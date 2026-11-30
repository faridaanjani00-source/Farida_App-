'use client'

import Link from 'next/link'
import CashflowChart from '@/components/charts/CashflowChart'
import SpendingPieChart from '@/components/charts/SpendingPieChart'
import HealthScoreCard from '@/components/HealthScoreCard'
import { formatRupiah, monthKey, monthLabel } from '@/lib/format'
import { useFinanceData } from '@/lib/use-finance-data'

export default function DashboardPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) return <div className="card">Memuat data…</div>

  const { summary, series, breakdown, budgetUsage, goalProgress, health, bills } = data
  const currentMonth = monthLabel(monthKey(new Date()))
  const totalBudget = budgetUsage.reduce((acc, item) => acc + Number(item.amount), 0)
  const totalUsed = budgetUsage.reduce((acc, item) => acc + Number(item.used), 0)
  const remainingBudget = totalBudget - totalUsed
  const upcomingBills = bills
    .filter((bill) => bill.status === 'unpaid')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5)
  const activeGoals = goalProgress.filter((goal) => !goal.completed_at).slice(0, 4)

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Ringkasan keuangan Anda per {currentMonth}.</p>
        </div>
        <Link className="button" href="/reports">Lihat Laporan</Link>
      </header>

      <div className="grid stats">
        <div className="card stat-card">
          <div className="stat-label">Total Saldo</div>
          <div className="stat-value">{formatRupiah(summary.totalBalance)}</div>
          <div className="stat-hint">Seluruh sumber dana aktif</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Pemasukan Bulan Ini</div>
          <div className="stat-value success-text">{formatRupiah(summary.incomeThisMonth)}</div>
          <div className="stat-hint">{currentMonth}</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Pengeluaran Bulan Ini</div>
          <div className="stat-value danger-text">{formatRupiah(summary.expenseThisMonth)}</div>
          <div className="stat-hint">{currentMonth}</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">Sisa Anggaran</div>
          <div className={`stat-value ${remainingBudget < 0 ? 'danger-text' : 'success-text'}`}>{formatRupiah(remainingBudget)}</div>
          <div className="stat-hint">{totalBudget > 0 ? `${((totalUsed / totalBudget) * 100).toFixed(1)}% terpakai` : 'Belum ada anggaran bulan ini'}</div>
        </div>
      </div>

      <div className="chart-grid">
        <section className="card">
          <div className="section-title">
            <h2>Grafik Ringkasan Arus Kas</h2>
            <span className="badge soft">12 bulan</span>
          </div>
          <CashflowChart data={series} />
        </section>
        <section className="card">
          <div className="section-title">
            <h2>Pengeluaran per Kategori</h2>
            <Link className="stat-hint" href="/analytics">Detail →</Link>
          </div>
          <SpendingPieChart data={breakdown} />
        </section>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="section-title">
            <h2>Tagihan Terdekat</h2>
            <Link className="stat-hint" href="/bills">Kelola →</Link>
          </div>
          <div className="stack">
            {upcomingBills.length === 0 && <div className="empty-state">Tidak ada tagihan belum dibayar.</div>}
            {upcomingBills.map((bill) => {
              const days = Math.ceil((new Date(bill.due_date).getTime() - Date.now()) / 86_400_000)
              return (
                <div className="list-row" key={bill.id}>
                  <div>
                    <strong>{bill.name}</strong>
                    <div className="stat-hint">Jatuh tempo {bill.due_date}</div>
                  </div>
                  <div className="right">
                    <strong>{formatRupiah(bill.amount)}</strong>
                    <div className={`chip ${days <= bill.reminder_days ? 'danger' : 'soft'}`}>{days < 0 ? 'Terlambat' : days === 0 ? 'Hari ini' : `${days} hari`}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="section-title">
            <h2>Progress Target Tabungan</h2>
            <Link className="stat-hint" href="/goals">Kelola →</Link>
          </div>
          <div className="stack">
            {activeGoals.length === 0 && <div className="empty-state">Belum ada target tabungan aktif.</div>}
            {activeGoals.map((goal) => (
              <div key={goal.id}>
                <div className="list-row">
                  <div>
                    <strong>{goal.name}</strong>
                    <div className="stat-hint">Target {formatRupiah(goal.target)} · {goal.target_date}</div>
                  </div>
                  <strong>{goal.percent.toFixed(0)}%</strong>
                </div>
                <div className="progress">
                  <div className="progress-bar" style={{ width: `${goal.percent}%` }} />
                </div>
                <div className="stat-hint">{formatRupiah(goal.saved)} terkumpul · sisa {formatRupiah(goal.remaining)}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="section-title">
            <h2>Anggaran Bulanan</h2>
            <Link className="stat-hint" href="/budgets">Kelola →</Link>
          </div>
          <div className="stack">
            {budgetUsage.length === 0 && <div className="empty-state">Belum ada anggaran untuk {currentMonth}.</div>}
            {budgetUsage.slice(0, 5).map((budget) => (
              <div key={budget.id}>
                <div className="list-row">
                  <div><strong>{budget.category_name}</strong><div className="stat-hint">{formatRupiah(budget.used)} / {formatRupiah(budget.amount)}</div></div>
                  <span className={`chip ${budget.status === 'lebih' || budget.status === 'penuh' ? 'danger' : budget.status === 'kritis' || budget.status === 'peringatan' ? 'warning' : 'success'}`}>{budget.percent.toFixed(0)}%</span>
                </div>
                <div className="progress">
                  <div className={`progress-bar ${budget.percent >= 90 ? 'danger' : budget.percent >= 75 ? 'warning' : ''}`} style={{ width: `${Math.min(100, budget.percent)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
        <HealthScoreCard health={health} />
      </div>
    </>
  )
}
