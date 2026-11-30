export type TransactionType = 'income' | 'expense'
export type WalletType = 'cash' | 'bank' | 'e_wallet' | 'other'
export type WalletPurpose = 'operational' | 'emergency' | 'savings' | 'investment'

export interface Category {
  id: string
  kind: TransactionType
  name: string
  is_system: boolean
}

export interface Wallet {
  id: string
  name: string
  type: WalletType
  purpose: WalletPurpose
  opening_balance: number
  balance: number
}

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  occurred_at: string
  note: string | null
  category_id: string
  wallet_id: string
  categories: Pick<Category, 'name' | 'kind'> | null
  wallets: Pick<Wallet, 'name'> | null
  recurring_id?: string | null
  period_key?: string | null
  source?: 'manual' | 'recurring' | 'bill'
}

export interface MonthlyPoint {
  key: string
  label: string
  income: number
  expense: number
}

export interface CategorySlice {
  name: string
  value: number
  percent: number
}

export interface FinanceSummary {
  totalBalance: number
  incomeThisMonth: number
  expenseThisMonth: number
  emergencyFund: number
  savings: number
  investment: number
  avgMonthlyIncome: number
  avgMonthlyExpense: number
  targets: {
    emergencyMin: number
    emergencyIdeal: number
    savings: number
    investment: number
  }
}

export interface HealthComponent {
  label: string
  score: number
  max: number
  detail: string
}

export interface HealthScore {
  score: number
  status: 'Sangat sehat' | 'Sehat' | 'Cukup' | 'Perlu perbaikan'
  color: string
  components: HealthComponent[]
  recommendation: string
}

/** Anggaran pengeluaran per kategori per bulan (YYYY-MM). */
export interface Budget {
  id: string
  category_id: string
  month: string
  amount: number
  created_at: string
}

export interface BudgetUsage extends Budget {
  category_name: string
  used: number
  remaining: number
  percent: number
  status: 'aman' | 'peringatan' | 'kritis' | 'penuh' | 'lebih'
}

export interface SavingsGoal {
  id: string
  name: string
  target: number
  target_date: string
  wallet_id: string | null
  note: string | null
  created_at: string
  completed_at: string | null
}

export interface GoalContribution {
  id: string
  goal_id: string
  amount: number
  occurred_at: string
  note: string | null
}

export interface GoalProgress extends SavingsGoal {
  saved: number
  remaining: number
  percent: number
  contribution_count: number
}

/** Penyesuaian saldo non-transaksi (transfer, setoran tabungan, utang/piutang). */
export interface BalanceAdjustment {
  id: string
  wallet_id: string
  amount: number
  reason: 'transfer' | 'goal' | 'debt' | 'receivable' | 'other'
  ref_id: string
  occurred_at: string
  note: string | null
}

export interface Transfer {
  id: string
  from_wallet_id: string
  to_wallet_id: string
  amount: number
  occurred_at: string
  note: string | null
}

export type BillStatus = 'unpaid' | 'paid'

export interface Bill {
  id: string
  name: string
  amount: number
  due_date: string
  category_id: string | null
  wallet_id: string | null
  status: BillStatus
  paid_at: string | null
  transaction_id: string | null
  note: string | null
  reminder_days: number
}

export type DebtKind = 'debt' | 'receivable'

export interface Debt {
  id: string
  kind: DebtKind
  person: string
  amount: number
  transaction_date: string
  due_date: string
  note: string | null
  created_at: string
}

export interface DebtPayment {
  id: string
  debt_id: string
  amount: number
  occurred_at: string
  note: string | null
}

export interface DebtProgress extends Debt {
  paid: number
  remaining: number
  percent: number
  payments: DebtPayment[]
  status: 'lunas' | 'belum lunas' | 'jatuh tempo'
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface RecurringRule {
  id: string
  type: TransactionType
  amount: number
  category_id: string
  wallet_id: string
  note: string | null
  frequency: RecurrenceFrequency
  start_date: string
  active: boolean
  created_at: string
  skip_periods?: string[]
}

export interface AppSettings {
  fullName: string
  currency: string
  timezone: string
  budgetAlerts: boolean
  billReminders: boolean
  debtReminders: boolean
  compactMode: boolean
}

export interface AppNotification {
  id: string
  title: string
  body: string
  kind: 'budget' | 'bill' | 'debt' | 'goal' | 'system'
  read: boolean
  created_at: string
}

export type CalendarKind = 'income' | 'expense' | 'bill' | 'debt' | 'receivable' | 'goal'

export interface CalendarEvent {
  id: string
  date: string
  kind: CalendarKind
  title: string
  amount: number
  detail: string
  status?: string
}

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly'

/** Bentuk minimum snapshot yang dibutuhkan selector. */
export type LocalSnapshotLike = {
  transactions: Transaction[]
  categories: Category[]
  wallets: Wallet[]
  budgets: Budget[]
  goals: SavingsGoal[]
  contributions: GoalContribution[]
  transfers: Transfer[]
  adjustments: BalanceAdjustment[]
  bills: Bill[]
  debts: Debt[]
  debtPayments: DebtPayment[]
  recurring: RecurringRule[]
  settings: AppSettings
  notifications: AppNotification[]
  account: { email: string; password: string; fullName: string }
}

export interface ReportRow {
  key: string
  label: string
  income: number
  expense: number
  net: number
  count: number
}
