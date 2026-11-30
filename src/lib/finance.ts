import type { SupabaseClient } from '@supabase/supabase-js'
import { monthKey, shortMonthLabel } from '@/lib/format'
import type {
  Category,
  CategorySlice,
  FinanceSummary,
  HealthScore,
  MonthlyPoint,
  Transaction,
  Wallet,
} from '@/lib/types'

const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0)
const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

/** 12 key bulan Asia/Jakarta, dari paling lama ke bulan berjalan. */
export function getMonthKeys(count = 12): string[] {
  const [year, month] = monthKey(new Date()).split('-').map(Number)
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1))
    return date.toISOString().slice(0, 7)
  })
}

export function buildMonthlySeries(
  transactions: Transaction[],
  keys: string[],
): MonthlyPoint[] {
  const grouped = new Map<string, { income: number; expense: number }>()
  keys.forEach((key) => grouped.set(key, { income: 0, expense: 0 }))

  transactions.forEach((tx) => {
    // Transaksi bertanggal masa depan tidak masuk grafik/statistik (masih bisa dilihat di tabel).
    if (new Date(tx.occurred_at).getTime() > Date.now()) return
    const bucket = grouped.get(monthKey(tx.occurred_at))
    if (!bucket) return
    bucket[tx.type] += Number(tx.amount)
  })

  return keys.map((key) => ({
    key,
    label: shortMonthLabel(key),
    ...grouped.get(key)!,
  }))
}

export function buildCategoryBreakdown(transactions: Transaction[]): CategorySlice[] {
  const totals = new Map<string, number>()

  transactions.forEach((tx) => {
    if (tx.type !== 'expense' || new Date(tx.occurred_at).getTime() > Date.now()) return
    const name = tx.categories?.name ?? 'Lainnya'
    totals.set(name, (totals.get(name) ?? 0) + Number(tx.amount))
  })

  const total = sum([...totals.values()])
  return [...totals.entries()]
    .map(([name, value]) => ({
      name,
      value,
      percent: total > 0 ? (value / total) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value)
}

export function buildSummary(
  wallets: Wallet[],
  transactions: Transaction[],
  series: MonthlyPoint[],
): FinanceSummary {
  const currentKey = monthKey(new Date())
  const now = Date.now()
  const thisMonth = transactions.filter(
    (tx) =>
      monthKey(tx.occurred_at) === currentKey &&
      new Date(tx.occurred_at).getTime() <= now,
  )
  const incomeThisMonth = sum(
    thisMonth.filter((tx) => tx.type === 'income').map((tx) => Number(tx.amount)),
  )
  const expenseThisMonth = sum(
    thisMonth.filter((tx) => tx.type === 'expense').map((tx) => Number(tx.amount)),
  )

  const walletTotal = (purpose?: Wallet['purpose']) =>
    sum(
      wallets
        .filter((wallet) => !purpose || wallet.purpose === purpose)
        .map((wallet) => Number(wallet.balance)),
    )

  // 6 bulan lengkap terakhir, tidak termasuk bulan berjalan.
  const completed = series.slice(-7, -1)
  const avgMonthlyIncome = completed.length
    ? sum(completed.map((point) => point.income)) / completed.length
    : incomeThisMonth
  const avgMonthlyExpense = completed.length
    ? sum(completed.map((point) => point.expense)) / completed.length
    : expenseThisMonth

  return {
    totalBalance: walletTotal(),
    incomeThisMonth,
    expenseThisMonth,
    emergencyFund: walletTotal('emergency'),
    savings: walletTotal('savings'),
    investment: walletTotal('investment'),
    avgMonthlyIncome,
    avgMonthlyExpense,
    targets: {
      emergencyMin: avgMonthlyIncome * 3,
      emergencyIdeal: avgMonthlyIncome * 6,
      savings: avgMonthlyIncome * 24,
      investment: avgMonthlyIncome * 6,
    },
  }
}

export function getHealthScore(summary: FinanceSummary): HealthScore {
  // Tanpa data pemasukan, semua target bernilai 0. Jangan beri skor/klaim target tercapai.
  if (summary.avgMonthlyIncome <= 0) {
    return {
      score: 0,
      status: 'Perlu perbaikan',
      color: '#dc2626',
      components: [
        { label: 'Dana darurat', score: 0, max: 35, detail: 'Menunggu data pemasukan' },
        { label: 'Tabungan', score: 0, max: 25, detail: 'Menunggu data pemasukan' },
        { label: 'Arus kas positif', score: 0, max: 25, detail: 'Menunggu data pemasukan' },
        { label: 'Investasi', score: 0, max: 15, detail: 'Menunggu data pemasukan' },
      ],
      recommendation: 'Belum ada data pemasukan. Tambahkan pemasukan agar target dan skor dapat dihitung.',
    }
  }

  const targets = summary.targets
  const emergencyTarget = Math.max(targets.emergencyIdeal, 1)
  const savingsTarget = Math.max(targets.savings, 1)
  const investmentTarget = Math.max(targets.investment, 1)

  const emergencyProgress = clamp01(summary.emergencyFund / emergencyTarget)
  const savingsProgress = clamp01(summary.savings / savingsTarget)
  const investmentProgress = clamp01(summary.investment / investmentTarget)

  const avgIncome = Math.max(summary.avgMonthlyIncome, 1)
  const savingsRate = (avgIncome - summary.avgMonthlyExpense) / avgIncome
  const cashflowProgress = clamp01(savingsRate / 0.2)

  const rawScores = [
    emergencyProgress * 35,
    savingsProgress * 25,
    cashflowProgress * 25,
    15 * savingsProgress * investmentProgress,
  ]

  const components = [
    {
      label: 'Dana darurat',
      score: Math.round(rawScores[0]),
      max: 35,
      detail: `${Math.round(emergencyProgress * 100)}% dari target 6× pemasukan`,
    },
    {
      label: 'Tabungan',
      score: Math.round(rawScores[1]),
      max: 25,
      detail: `${Math.round(savingsProgress * 100)}% dari target 24× pemasukan`,
    },
    {
      label: 'Arus kas positif',
      score: Math.round(rawScores[2]),
      max: 25,
      detail: `Rasio tabung ${Math.round(savingsRate * 100)}% (target ≥ 20%)`,
    },
    {
      label: 'Investasi',
      score: Math.round(rawScores[3]),
      max: 15,
      detail: 'Dihitung setelah target tabungan tercapai',
    },
  ]

  // Skor akhir dibulatkan sekali di akhir sesuai rumus PRD.
  const score = Math.min(100, Math.round(sum(rawScores)))

  let status: HealthScore['status']
  let color: string
  if (score >= 80) {
    status = 'Sangat sehat'
    color = '#16a34a'
  } else if (score >= 60) {
    status = 'Sehat'
    color = '#2563eb'
  } else if (score >= 40) {
    status = 'Cukup'
    color = '#d97706'
  } else {
    status = 'Perlu perbaikan'
    color = '#dc2626'
  }

  let recommendation: string
  if (summary.emergencyFund < targets.emergencyMin) {
    recommendation = 'Prioritaskan dana darurat hingga 3× pemasukan bulanan.'
  } else if (summary.emergencyFund < targets.emergencyIdeal) {
    recommendation = 'Perkuat dana darurat ke 6× pemasukan bulanan.'
  } else if (summary.savings < targets.savings) {
    recommendation = 'Setelah dana darurat terpenuhi, target berikutnya adalah tabungan 24× pemasukan.'
  } else if (summary.investment < targets.investment) {
    recommendation = 'Tabungan tercapai. Mulai alokasi investasi bertahap.'
  } else {
    recommendation = 'Pertahankan arus kas positif dan evaluasi tiap bulan.'
  }

  return { score, status, color, components, recommendation }
}

const TRANSACTION_PAGE_SIZE = 1000

/**
 * PostgREST membatasi hasil default (biasanya 1.000 baris). Ambil per halaman
 * agar grafik/ringkasan tidak dipotong tanpa error.
 */
async function fetchTransactions(
  supabase: SupabaseClient,
  userId: string,
  start: string,
): Promise<Transaction[]> {
  const rows: Transaction[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('transactions')
      .select(
        'id, type, amount, occurred_at, note, category_id, wallet_id, categories(name, kind), wallets(name)',
      )
      .eq('user_id', userId)
      .gte('occurred_at', start)
      .order('occurred_at', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + TRANSACTION_PAGE_SIZE - 1)

    if (error) throw new Error(error.message)

    const batch = (data ?? []).map((row: any) => ({
      ...row,
      categories: Array.isArray(row.categories) ? row.categories[0] ?? null : row.categories ?? null,
      wallets: Array.isArray(row.wallets) ? row.wallets[0] ?? null : row.wallets ?? null,
    })) as Transaction[]
    rows.push(...batch)
    if (batch.length < TRANSACTION_PAGE_SIZE) break
    from += TRANSACTION_PAGE_SIZE
  }

  return rows
}

export async function getFinanceData(supabase: SupabaseClient, userId: string) {
  const monthKeys = getMonthKeys(12)
  const start = `${monthKeys[0]}-01T00:00:00+07:00`

  const [walletsResult, categoriesResult] = await Promise.all([
    supabase
      .from('wallet_balances')
      .select('id, name, type, purpose, opening_balance, balance')
      .eq('user_id', userId)
      .order('name'),
    supabase
      .from('categories')
      .select('id, kind, name, is_system')
      .order('kind')
      .order('name'),
  ])

  const error = walletsResult.error ?? categoriesResult.error
  if (error) throw new Error(error.message)

  const wallets = (walletsResult.data ?? []) as Wallet[]
  const categories = (categoriesResult.data ?? []) as Category[]
  const transactions = await fetchTransactions(supabase, userId, start)

  const series = buildMonthlySeries(transactions, monthKeys)
  const summary = buildSummary(wallets, transactions, series)
  const breakdown = buildCategoryBreakdown(transactions)
  const health = getHealthScore(summary)

  return {
    wallets,
    categories,
    transactions,
    series,
    summary,
    breakdown,
    health,
    monthKeys,
    recent: transactions.slice(0, 10),
  }
}
