import { monthKey } from '@/lib/format'
import type {
  AppNotification,
  Bill,
  BudgetUsage,
  CalendarEvent,
  CategorySlice,
  DebtProgress,
  FinanceSummary,
  GoalProgress,
  LocalSnapshotLike,
  ReportPeriod,
  ReportRow,
  Transaction,
} from '@/lib/types'

/** Turunan dari snapshot; tidak menyimpan state sendiri. */

const sum = (values: number[]) => values.reduce((acc, value) => acc + Number(value), 0)
const todayKey = () => new Date().toISOString().slice(0, 10)

export function getBudgetUsage(
  budgets: LocalSnapshotLike['budgets'],
  transactions: Transaction[],
  categories: LocalSnapshotLike['categories'],
  month = monthKey(new Date()),
): BudgetUsage[] {
  return budgets
    .filter((budget) => budget.month === month)
    .map((budget) => {
      const used = sum(
        transactions
          .filter((tx) => tx.type === 'expense' && tx.category_id === budget.category_id && monthKey(tx.occurred_at) === month)
          .map((tx) => tx.amount),
      )
      const percent = Number(budget.amount) > 0 ? (used / Number(budget.amount)) * 100 : 0
      const status: BudgetUsage['status'] =
        used > Number(budget.amount) ? 'lebih'
          : percent >= 100 ? 'penuh'
            : percent >= 90 ? 'kritis'
              : percent >= 75 ? 'peringatan'
                : 'aman'
      return {
        ...budget,
        category_name: categories.find((item) => item.id === budget.category_id)?.name ?? 'Kategori dihapus',
        used,
        remaining: Number(budget.amount) - used,
        percent,
        status,
      }
    })
    .sort((a, b) => b.percent - a.percent)
}

export function getGoalProgress(snapshot: LocalSnapshotLike): GoalProgress[] {
  return snapshot.goals.map((goal) => {
    const contributions = snapshot.contributions.filter((item) => item.goal_id === goal.id)
    const saved = sum(contributions.map((item) => item.amount))
    return {
      ...goal,
      saved,
      remaining: Math.max(0, Number(goal.target) - saved),
      percent: Number(goal.target) > 0 ? Math.min(100, (saved / Number(goal.target)) * 100) : 0,
      contribution_count: contributions.length,
    }
  })
}

export function getDebtProgress(snapshot: LocalSnapshotLike): DebtProgress[] {
  return snapshot.debts.map((debt) => {
    const payments = snapshot.debtPayments
      .filter((item) => item.debt_id === debt.id)
      .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    const paid = sum(payments.map((item) => item.amount))
    const remaining = Math.max(0, Number(debt.amount) - paid)
    return {
      ...debt,
      paid,
      remaining,
      percent: Number(debt.amount) > 0 ? Math.min(100, (paid / Number(debt.amount)) * 100) : 0,
      payments,
      status: remaining <= 0 ? 'lunas' : debt.due_date < todayKey() ? 'jatuh tempo' : 'belum lunas',
    }
  })
}

export function getCalendarEvents(snapshot: LocalSnapshotLike): CalendarEvent[] {
  const events: CalendarEvent[] = []

  snapshot.transactions.forEach((tx) => {
    events.push({
      id: tx.id,
      date: tx.occurred_at.slice(0, 10),
      kind: tx.type,
      title: tx.note?.replace(/^\[seed\]\s*/, '') || tx.categories?.name || 'Transaksi',
      amount: Number(tx.amount),
      detail: `${tx.categories?.name ?? 'Tanpa kategori'} · ${tx.wallets?.name ?? '-'}`,
    })
  })

  snapshot.bills.forEach((bill) => {
    events.push({
      id: bill.id,
      date: bill.due_date,
      kind: 'bill',
      title: bill.name,
      amount: Number(bill.amount),
      detail: bill.status === 'paid' ? 'Sudah dibayar' : 'Belum dibayar',
      status: bill.status,
    })
  })

  snapshot.debts.forEach((debt) => {
    events.push({
      id: debt.id,
      date: debt.due_date,
      kind: debt.kind,
      title: `${debt.kind === 'debt' ? 'Utang' : 'Piutang'}: ${debt.person}`,
      amount: Number(debt.amount),
      detail: debt.note || 'Jatuh tempo',
      status: debt.due_date < todayKey() ? 'jatuh tempo' : 'aktif',
    })
  })

  snapshot.goals.forEach((goal) => {
    events.push({
      id: goal.id,
      date: goal.target_date,
      kind: 'goal',
      title: `Target: ${goal.name}`,
      amount: Number(goal.target),
      detail: goal.completed_at ? 'Tercapai' : 'Target pencapaian',
      status: goal.completed_at ? 'tercapai' : 'aktif',
    })
  })

  return events.sort((a, b) => a.date.localeCompare(b.date))
}

export interface InsightItem {
  label: string
  value: string
  detail: string
  tone: 'good' | 'warn' | 'info'
}

export function getInsights(
  snapshot: LocalSnapshotLike,
  summary: FinanceSummary,
  breakdown: CategorySlice[],
): InsightItem[] {
  const current = monthKey(new Date())
  const previousDate = new Date()
  previousDate.setMonth(previousDate.getMonth() - 1)
  const previous = monthKey(previousDate)
  const expenseNow = sum(
    snapshot.transactions
      .filter((tx) => tx.type === 'expense' && monthKey(tx.occurred_at) === current)
      .map((tx) => tx.amount),
  )
  const expenseBefore = sum(
    snapshot.transactions
      .filter((tx) => tx.type === 'expense' && monthKey(tx.occurred_at) === previous)
      .map((tx) => tx.amount),
  )
  const change = expenseBefore > 0 ? ((expenseNow - expenseBefore) / expenseBefore) * 100 : 0
  const savingsRate = summary.incomeThisMonth > 0
    ? ((summary.incomeThisMonth - summary.expenseThisMonth) / summary.incomeThisMonth) * 100
    : 0
  const top = breakdown[0]
  const topShare = top?.percent ?? 0

  const insights: InsightItem[] = [
    {
      label: 'Kategori terbesar',
      value: top?.name ?? 'Belum ada data',
      detail: top ? `${top.percent.toFixed(1)}% dari total pengeluaran · ${formatShort(top.value)}` : 'Tambahkan transaksi pengeluaran.',
      tone: 'info',
    },
    {
      label: 'Pengeluaran vs bulan lalu',
      value: expenseBefore > 0 ? `${change >= 0 ? '+' : ''}${change.toFixed(1)}%` : 'Belum ada data',
      detail: `${formatShort(expenseNow)} bulan ini vs ${formatShort(expenseBefore)} bulan lalu`,
      tone: change > 10 ? 'warn' : change <= 0 ? 'good' : 'info',
    },
    {
      label: 'Persentase tabungan',
      value: `${savingsRate.toFixed(1)}%`,
      detail: savingsRate >= 20 ? 'Sudah mencapai target 20%.' : 'Target rasio tabung minimal 20% dari pemasukan.',
      tone: savingsRate >= 20 ? 'good' : 'warn',
    },
  ]

  if (topShare > 30) {
    insights.push({
      label: 'Pola pengeluaran',
      value: `${top?.name} mendominasi`,
      detail: `Hampir ${topShare.toFixed(0)}% pengeluaran berasal dari satu kategori. Evaluasi transaksi di kategori ini.`,
      tone: 'warn',
    })
  }
  if (summary.incomeThisMonth > 0 && summary.expenseThisMonth > summary.incomeThisMonth) {
    insights.push({
      label: 'Rekomendasi penghematan',
      value: 'Arus kas negatif',
      detail: 'Pengeluaran bulan ini melebihi pemasukan. Tunda belanja non-prioritas dan tinjau anggaran kategori terbesar.',
      tone: 'warn',
    })
  } else if (topShare > 0) {
    insights.push({
      label: 'Rekomendasi penghematan',
      value: `Tinjau ${top?.name}`,
      detail: `Mengurangi 10% pengeluaran ${top?.name} dapat menghemat sekitar ${formatShort(top!.value * 0.1)} per periode.`,
      tone: 'good',
    })
  }

  return insights
}

export function formatShort(value: number) {
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(1)} M`
  if (abs >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1)} jt`
  if (abs >= 1_000) return `Rp ${(value / 1_000).toFixed(0)} rb`
  return `Rp ${Math.round(value)}`
}

function weekKey(date: string) {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() - day + 1)
  return d.toISOString().slice(0, 10)
}

export function getReportRows(transactions: Transaction[], period: ReportPeriod, limit: number): ReportRow[] {
  const buckets = new Map<string, { income: number; expense: number; count: number; label: string }>()
  const sorted = [...transactions].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))

  sorted.forEach((tx) => {
    const date = tx.occurred_at.slice(0, 10)
    const key = period === 'daily' ? date : period === 'weekly' ? weekKey(date) : period === 'monthly' ? date.slice(0, 7) : date.slice(0, 4)
    if (!buckets.has(key)) buckets.set(key, { income: 0, expense: 0, count: 0, label: key })
    const bucket = buckets.get(key)!
    bucket[tx.type] += Number(tx.amount)
    bucket.count += 1
  })

  return [...buckets.entries()]
    .map(([key, bucket]) => ({
      key,
      label: bucket.label,
      income: bucket.income,
      expense: bucket.expense,
      net: bucket.income - bucket.expense,
      count: bucket.count,
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-limit)
}

export function getCategoryReport(transactions: Transaction[]) {
  const totals = new Map<string, number>()
  transactions
    .filter((tx) => tx.type === 'expense')
    .forEach((tx) => {
      const name = tx.categories?.name ?? 'Lainnya'
      totals.set(name, (totals.get(name) ?? 0) + Number(tx.amount))
    })
  return [...totals.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
}

export function getWalletReport(transactions: Transaction[], wallets: LocalSnapshotLike['wallets']) {
  return wallets.map((wallet) => {
    const related = transactions.filter((tx) => tx.wallet_id === wallet.id)
    return {
      id: wallet.id,
      name: wallet.name,
      income: sum(related.filter((tx) => tx.type === 'income').map((tx) => tx.amount)),
      expense: sum(related.filter((tx) => tx.type === 'expense').map((tx) => tx.amount)),
      balance: Number(wallet.balance),
    }
  })
}

export interface AlertItem {
  id: string
  title: string
  body: string
  kind: AppNotification['kind']
}

/** Pengingat dihitung dari data aktual, bukan disimpan statis. */
export function computeAlerts(snapshot: LocalSnapshotLike, budgetUsage: BudgetUsage[]): AlertItem[] {
  const alerts: AlertItem[] = []
  const today = todayKey()

  if (snapshot.settings.budgetAlerts) {
    budgetUsage.forEach((budget) => {
      if (budget.percent >= 75) {
        alerts.push({
          id: `budget-${budget.id}`,
          title: budget.percent > 100 ? 'Anggaran terlampaui' : `Anggaran ${budget.percent >= 90 ? 'kritis' : 'mencapai 75%'}`,
          body: `${budget.category_name}: ${budget.percent.toFixed(0)}% terpakai, sisa ${formatShort(budget.remaining)}.`,
          kind: 'budget',
        })
      }
    })
  }

  if (snapshot.settings.billReminders) {
    snapshot.bills
      .filter((bill: Bill) => bill.status === 'unpaid')
      .forEach((bill) => {
        const days = Math.ceil((new Date(bill.due_date).getTime() - new Date(today).getTime()) / 86_400_000)
        if (days <= bill.reminder_days) {
          alerts.push({
            id: `bill-${bill.id}`,
            title: days < 0 ? 'Tagihan terlambat' : days === 0 ? 'Tagihan jatuh tempo hari ini' : `Tagihan ${days} hari lagi`,
            body: `${bill.name} · ${formatShort(bill.amount)} · jatuh tempo ${bill.due_date}`,
            kind: 'bill',
          })
        }
      })
  }

  if (snapshot.settings.debtReminders) {
    getDebtProgress(snapshot)
      .filter((debt) => debt.status !== 'lunas' && debt.due_date <= today)
      .forEach((debt) => {
        alerts.push({
          id: `debt-${debt.id}`,
          title: debt.kind === 'debt' ? 'Utang jatuh tempo' : 'Piutang jatuh tempo',
          body: `${debt.person} · sisa ${formatShort(debt.remaining)} · ${debt.due_date}`,
          kind: 'debt',
        })
      })
  }

  return alerts
}
