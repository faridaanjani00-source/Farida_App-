'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  buildCategoryBreakdown,
  buildMonthlySeries,
  buildSummary,
  getHealthScore,
  getMonthKeys,
} from '@/lib/finance'
import { getSnapshot, subscribe, type LocalSnapshot } from '@/lib/local-store'
import {
  computeAlerts,
  getBudgetUsage,
  getCalendarEvents,
  getDebtProgress,
  getGoalProgress,
  getInsights,
} from '@/lib/selectors'
import type { CategorySlice, HealthScore, MonthlyPoint, Transaction, Wallet } from '@/lib/types'

export interface FinanceData extends LocalSnapshot {
  monthKeys: string[]
  series: MonthlyPoint[]
  summary: ReturnType<typeof buildSummary>
  breakdown: CategorySlice[]
  health: HealthScore
  recent: Transaction[]
  wallets: Wallet[]
  budgetUsage: ReturnType<typeof getBudgetUsage>
  goalProgress: ReturnType<typeof getGoalProgress>
  debtProgress: ReturnType<typeof getDebtProgress>
  calendarEvents: ReturnType<typeof getCalendarEvents>
  insights: ReturnType<typeof getInsights>
  alerts: ReturnType<typeof computeAlerts>
}

function compute(): FinanceData {
  const snapshot = getSnapshot()
  const monthKeys = getMonthKeys(12)
  const series = buildMonthlySeries(snapshot.transactions, monthKeys)
  const summary = buildSummary(snapshot.wallets, snapshot.transactions, series)
  const breakdown = buildCategoryBreakdown(snapshot.transactions)
  const health = getHealthScore(summary)
  const budgetUsage = getBudgetUsage(snapshot.budgets, snapshot.transactions, snapshot.categories)
  const goalProgress = getGoalProgress(snapshot)
  const debtProgress = getDebtProgress(snapshot)
  const calendarEvents = getCalendarEvents(snapshot)

  return {
    ...snapshot,
    monthKeys,
    series,
    summary,
    breakdown,
    health,
    recent: snapshot.transactions.slice(0, 10),
    budgetUsage,
    goalProgress,
    debtProgress,
    calendarEvents,
    insights: getInsights(snapshot, summary, breakdown),
    alerts: computeAlerts(snapshot, budgetUsage),
  }
}

export function useFinanceData() {
  const [data, setData] = useState<FinanceData | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setData(compute())
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
    return subscribe(refresh)
  }, [refresh])

  return { data, loading, refresh }
}
