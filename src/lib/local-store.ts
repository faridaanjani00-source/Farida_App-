'use client'

import { SESSION_COOKIE } from '@/lib/session-constants'
import type {
  AppNotification,
  AppSettings,
  BalanceAdjustment,
  Bill,
  Budget,
  Category,
  Debt,
  DebtPayment,
  GoalContribution,
  RecurringRule,
  SavingsGoal,
  Transaction,
  Transfer,
  Wallet,
  WalletPurpose,
  WalletType,
} from '@/lib/types'

/**
 * Penyimpanan data Anvora (localStorage). Satu objek JSON ditulis sekaligus,
 * sehingga setiap operasi multi-langkah bersifat atomik.
 */
const DB_KEY = 'anvora.db.v1'
const DB_PREFIX = 'anvora.db.v1:'
const LEGACY_KEYS = ['fintrack.db.v2', 'fintrack.db.v1']
const SESSION_KEY = 'anvora.session.v1'
const LEGACY_SESSION_KEYS = ['fintrack.session.v1']
const LEGACY_DEMO_EMAIL = 'demo@fintrack.id'
export const CHANGE_EVENT = 'anvora:changed'

export const DEMO_EMAIL = 'demo@anvora.id'
export const DEMO_PASSWORD = 'Demo12345!'

function accountKey(email: string) {
  return `${DB_PREFIX}${email.trim().toLowerCase()}`
}

export interface LocalSession {
  email: string
  fullName: string
}

type StoredWallet = Omit<Wallet, 'balance'>

export interface LocalDb {
  account: { email: string; password: string; fullName: string }
  categories: Category[]
  wallets: StoredWallet[]
  transactions: Transaction[]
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
}

export interface LocalSnapshot {
  account: LocalDb['account']
  categories: Category[]
  wallets: Wallet[]
  transactions: Transaction[]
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
}

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function seedDb(): LocalDb {
  return {
    account: { email: DEMO_EMAIL, password: DEMO_PASSWORD, fullName: 'Demo Pengguna' },
    categories: [
      { id: 'cat-1', kind: 'expense', name: 'Kebutuhan pribadi', is_system: true },
      { id: 'cat-2', kind: 'expense', name: 'kesehatan', is_system: true },
      { id: 'cat-3', kind: 'expense', name: 'makan minum', is_system: true },
      { id: 'cat-4', kind: 'expense', name: 'transportasi', is_system: true },
      { id: 'cat-5', kind: 'expense', name: 'lain lain', is_system: true },
      { id: 'cat-6', kind: 'income', name: 'gaji', is_system: true },
      { id: 'cat-7', kind: 'income', name: 'penghasilan tambahan', is_system: true },
      { id: 'cat-8', kind: 'income', name: 'lain-lain', is_system: true },
    ],
    wallets: [
      { id: 'wal-1', name: 'Dompet Tunai', type: 'cash', purpose: 'operational', opening_balance: 1_500_000 },
      { id: 'wal-2', name: 'Rekening BCA', type: 'bank', purpose: 'operational', opening_balance: 12_000_000 },
      { id: 'wal-3', name: 'Dana Darurat', type: 'bank', purpose: 'emergency', opening_balance: 45_000_000 },
      { id: 'wal-4', name: 'Tabungan', type: 'bank', purpose: 'savings', opening_balance: 180_000_000 },
      { id: 'wal-5', name: 'Investasi', type: 'other', purpose: 'investment', opening_balance: 30_000_000 },
    ],
    transactions: [],
    budgets: [],
    goals: [],
    contributions: [],
    transfers: [],
    adjustments: [],
    bills: [],
    debts: [],
    debtPayments: [],
    recurring: [],
    settings: {
      fullName: 'Demo Pengguna',
      currency: 'IDR',
      timezone: 'Asia/Jakarta',
      budgetAlerts: true,
      billReminders: true,
      debtReminders: true,
      compactMode: false,
    },
    notifications: [],
  }
}

function normalize(value: Partial<LocalDb> | null | undefined): LocalDb {
  const base = seedDb()
  if (!value) return base
  const account = value.account ?? base.account
  if (account.email === 'demo@fintrack.id') account.email = DEMO_EMAIL

  return {
    account,
    categories: Array.isArray(value.categories) ? value.categories : base.categories,
    wallets: Array.isArray(value.wallets) ? value.wallets : base.wallets,
    transactions: Array.isArray(value.transactions) ? value.transactions : [],
    budgets: Array.isArray(value.budgets) ? value.budgets : [],
    goals: Array.isArray(value.goals) ? value.goals : [],
    contributions: Array.isArray(value.contributions) ? value.contributions : [],
    transfers: Array.isArray(value.transfers) ? value.transfers : [],
    adjustments: Array.isArray(value.adjustments) ? value.adjustments : [],
    bills: Array.isArray(value.bills) ? value.bills : [],
    debts: Array.isArray(value.debts) ? value.debts : [],
    debtPayments: Array.isArray(value.debtPayments) ? value.debtPayments : [],
    recurring: Array.isArray(value.recurring) ? value.recurring : [],
    settings: { ...base.settings, ...(value.settings ?? {}) },
    notifications: Array.isArray(value.notifications) ? value.notifications : [],
  }
}

function parseDb(raw: string | null): LocalDb | null {
  if (!raw) return null
  try {
    return normalize(JSON.parse(raw) as Partial<LocalDb>)
  } catch {
    return null
  }
}

/** Data tiap pengguna disimpan terpisah agar akun baru tidak menimpa akun lain. */
function findStoredDb(email: string): LocalDb | null {
  if (typeof window === 'undefined') return null
  const normalizedEmail = email.trim().toLowerCase()
  const candidates = [accountKey(normalizedEmail), DB_KEY, ...LEGACY_KEYS]
  for (const key of candidates) {
    const db = parseDb(window.localStorage.getItem(key))
    if (db && db.account.email === normalizedEmail) return db
  }
  return null
}

function saveAccountDb(db: LocalDb) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(accountKey(db.account.email), JSON.stringify(db))
  } catch {
    // localStorage penuh: perubahan tetap berlaku selama sesi ini.
  }
}

function ensureDemoAccount() {
  if (typeof window === 'undefined') return
  if (!window.localStorage.getItem(accountKey(DEMO_EMAIL))) {
    window.localStorage.setItem(accountKey(DEMO_EMAIL), JSON.stringify(seedDb()))
  }
}

function readSessionUnsafe(): LocalSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw =
      window.localStorage.getItem(SESSION_KEY) ??
      LEGACY_SESSION_KEYS.map((key) => window.localStorage.getItem(key)).find(Boolean)
    return raw ? (JSON.parse(raw) as LocalSession) : null
  } catch {
    return null
  }
}

function readDb(): LocalDb {
  if (typeof window === 'undefined') return seedDb()
  const session = readSessionUnsafe()
  const email = session?.email ?? null
  if (email) {
    const db = findStoredDb(email)
    if (db) {
      writeDb(db)
      return db
    }
  } else {
    for (const key of [DB_KEY, accountKey(DEMO_EMAIL), ...LEGACY_KEYS]) {
      const db = parseDb(window.localStorage.getItem(key))
      if (db) {
        ensureDemoAccount()
        writeDb(db)
        return db
      }
    }
  }
  const seeded = seedDb()
  writeDb(seeded)
  return seeded
}

function writeDb(db: LocalDb) {
  if (typeof window === 'undefined') return
  try {
    saveAccountDb(db)
    // Snapshot aktif dipakai halaman sebelum sesi dibaca.
    window.localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // localStorage penuh: perubahan tetap berlaku selama sesi ini.
  }
}

export function notify() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function subscribe(listener: () => void) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(CHANGE_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

function assertAmount(value: number, label = 'Nominal') {
  if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
    throw new Error(`${label} harus lebih dari 0.`)
  }
  return Number(value)
}

function assertDate(value: string, label = 'Tanggal') {
  if (!value || Number.isNaN(new Date(value).getTime())) {
    throw new Error(`${label} tidak valid.`)
  }
  return value
}

function assertWallet(db: LocalDb, walletId: string) {
  if (!db.wallets.some((wallet) => wallet.id === walletId)) {
    throw new Error('Sumber dana tidak ditemukan.')
  }
}

function addNotification(db: LocalDb, title: string, body: string, kind: AppNotification['kind']) {
  db.notifications.unshift({
    id: uid('notif'),
    title,
    body,
    kind,
    read: false,
    created_at: new Date().toISOString(),
  })
  db.notifications = db.notifications.slice(0, 60)
}

function withBalances(db: LocalDb): Wallet[] {
  return db.wallets.map((wallet) => {
    const related = db.transactions.filter((tx) => tx.wallet_id === wallet.id)
    const income = related.filter((tx) => tx.type === 'income').reduce((acc, tx) => acc + Number(tx.amount), 0)
    const expense = related.filter((tx) => tx.type === 'expense').reduce((acc, tx) => acc + Number(tx.amount), 0)
    const adjustment = db.adjustments
      .filter((item) => item.wallet_id === wallet.id)
      .reduce((acc, item) => acc + Number(item.amount), 0)
    return { ...wallet, balance: Number(wallet.opening_balance) + income - expense + adjustment }
  })
}

function periodKey(date: string, frequency: RecurringRule['frequency']) {
  const d = new Date(date)
  if (frequency === 'daily') return d.toISOString().slice(0, 10)
  if (frequency === 'weekly') {
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
    const day = monday.getUTCDay() || 7
    monday.setUTCDate(monday.getUTCDate() - day + 1)
    return monday.toISOString().slice(0, 10)
  }
  if (frequency === 'monthly') return date.slice(0, 7)
  return date.slice(0, 4)
}

function nextDate(date: string, frequency: RecurringRule['frequency']) {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  if (frequency === 'daily') d.setUTCDate(d.getUTCDate() + 1)
  if (frequency === 'weekly') d.setUTCDate(d.getUTCDate() + 7)
  if (frequency === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1)
  if (frequency === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

/** Membuat transaksi berulang yang jatuh tempo, maksimal 1 kali per periode. */
function processRecurring(db: LocalDb): boolean {
  let changed = false
  const today = new Date().toISOString().slice(0, 10)

  for (const rule of db.recurring) {
    if (!rule.active) continue
    let cursor = rule.start_date.slice(0, 10)
    let guard = 0
    while (cursor <= today && guard < 2000) {
      guard += 1
      const key = periodKey(cursor, rule.frequency)
      const skip = rule.skip_periods ?? []
      const exists = db.transactions.some((tx) => tx.recurring_id === rule.id && tx.period_key === key)
      if (!exists && !skip.includes(key)) {
        const category = db.categories.find((item) => item.id === rule.category_id)
        const wallet = db.wallets.find((item) => item.id === rule.wallet_id)
        if (category && wallet) {
          db.transactions.push({
            id: uid('tx-rec'),
            type: rule.type,
            amount: Number(rule.amount),
            occurred_at: `${cursor}T07:00:00.000Z`,
            note: rule.note || `Transaksi berulang ${rule.frequency}`,
            category_id: rule.category_id,
            wallet_id: rule.wallet_id,
            categories: { name: category.name, kind: category.kind },
            wallets: { name: wallet.name },
            recurring_id: rule.id,
            period_key: key,
            source: 'recurring',
          })
          changed = true
        }
      }
      cursor = nextDate(cursor, rule.frequency)
    }
  }

  if (changed) {
    db.transactions.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    writeDb(db)
  }
  return changed
}

export function getSnapshot(): LocalSnapshot {
  const db = readDb()
  processRecurring(db)
  return {
    account: db.account,
    categories: db.categories,
    wallets: withBalances(db),
    transactions: db.transactions,
    budgets: db.budgets,
    goals: db.goals,
    contributions: db.contributions,
    transfers: db.transfers,
    adjustments: db.adjustments,
    bills: db.bills,
    debts: db.debts,
    debtPayments: db.debtPayments,
    recurring: db.recurring,
    settings: db.settings,
    notifications: db.notifications,
  }
}

/* ----------------------------- Transaksi ----------------------------- */

export function addTransaction(
  input: {
    type: Transaction['type']
    amount: number
    occurred_at: string
    category_id: string
    wallet_id: string
    note: string | null
  },
  options?: { source?: Transaction['source']; recurring_id?: string; period_key?: string; allowDuplicate?: boolean },
) {
  const db = readDb()
  const amount = assertAmount(input.amount)
  assertDate(input.occurred_at, 'Tanggal transaksi')
  assertWallet(db, input.wallet_id)
  const category = db.categories.find((item) => item.id === input.category_id)
  if (!category) throw new Error('Kategori tidak ditemukan.')
  if (category.kind !== input.type) throw new Error('Kategori tidak sesuai dengan jenis transaksi.')

  if (!options?.allowDuplicate) {
    const duplicate = db.transactions.some(
      (tx) =>
        tx.type === input.type &&
        Number(tx.amount) === amount &&
        tx.occurred_at === input.occurred_at &&
        tx.category_id === input.category_id &&
        tx.wallet_id === input.wallet_id &&
        (tx.note ?? '') === (input.note ?? ''),
    )
    if (duplicate) throw new Error('Transaksi yang sama sudah tercatat.')
  }

  db.transactions.push({
    id: uid('tx'),
    type: input.type,
    amount,
    occurred_at: input.occurred_at,
    note: input.note?.trim() || null,
    category_id: input.category_id,
    wallet_id: input.wallet_id,
    categories: { name: category.name, kind: category.kind },
    wallets: { name: db.wallets.find((item) => item.id === input.wallet_id)!.name },
    recurring_id: options?.recurring_id ?? null,
    period_key: options?.period_key ?? null,
    source: options?.source ?? 'manual',
  })
  db.transactions.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
  writeDb(db)
  notify()
}

export function updateTransaction(
  id: string,
  patch: Partial<Pick<Transaction, 'type' | 'amount' | 'occurred_at' | 'category_id' | 'wallet_id' | 'note'>>,
) {
  const db = readDb()
  const index = db.transactions.findIndex((tx) => tx.id === id)
  if (index < 0) throw new Error('Transaksi tidak ditemukan.')
  const current = db.transactions[index]
  const next = { ...current, ...patch }
  if (patch.amount !== undefined) next.amount = assertAmount(patch.amount)
  if (patch.occurred_at !== undefined) assertDate(patch.occurred_at)
  assertWallet(db, next.wallet_id)
  const category = db.categories.find((item) => item.id === next.category_id)
  if (!category) throw new Error('Kategori tidak ditemukan.')
  if (category.kind !== next.type) throw new Error('Kategori tidak sesuai dengan jenis transaksi.')
  db.transactions[index] = {
    ...next,
    note: next.note?.trim() || null,
    categories: { name: category.name, kind: category.kind },
    wallets: { name: db.wallets.find((item) => item.id === next.wallet_id)!.name },
  }
  db.transactions.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
  writeDb(db)
  notify()
}

export function deleteTransaction(id: string) {
  const db = readDb()
  const tx = db.transactions.find((item) => item.id === id)
  if (!tx) throw new Error('Transaksi tidak ditemukan.')

  if (tx.recurring_id && tx.period_key) {
    const rule = db.recurring.find((item) => item.id === tx.recurring_id)
    if (rule) {
      rule.skip_periods = [...(rule.skip_periods ?? []), tx.period_key]
    }
  }
  db.transactions = db.transactions.filter((item) => item.id !== id)
  db.bills = db.bills.map((bill) =>
    bill.transaction_id === id ? { ...bill, status: 'unpaid', paid_at: null, transaction_id: null } : bill,
  )
  writeDb(db)
  notify()
}

/* ------------------------------- Dompet ------------------------------- */

export function addWallet(input: {
  name: string
  type: WalletType
  purpose: WalletPurpose
  opening_balance: number
}) {
  const db = readDb()
  const name = input.name.trim()
  if (!name) throw new Error('Nama sumber dana wajib diisi.')
  if (db.wallets.some((wallet) => wallet.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Nama sumber dana sudah digunakan.')
  }
  if (!Number.isFinite(Number(input.opening_balance))) throw new Error('Saldo awal tidak valid.')
  db.wallets.push({ id: uid('wal'), name, type: input.type, purpose: input.purpose, opening_balance: Number(input.opening_balance) })
  writeDb(db)
  notify()
}

export function updateWallet(
  walletId: string,
  patch: { name: string; type: WalletType; purpose: WalletPurpose; opening_balance: number },
) {
  const db = readDb()
  const name = patch.name.trim()
  if (!name) throw new Error('Nama sumber dana wajib diisi.')
  if (!Number.isFinite(Number(patch.opening_balance))) throw new Error('Saldo awal tidak valid.')
  db.wallets = db.wallets.map((wallet) => (wallet.id === walletId ? { ...wallet, ...patch, name } : wallet))
  db.transactions = db.transactions.map((tx) =>
    tx.wallet_id === walletId && tx.wallets ? { ...tx, wallets: { name } } : tx,
  )
  writeDb(db)
  notify()
}

export function deleteWallet(walletId: string) {
  const db = readDb()
  const used =
    db.transactions.some((tx) => tx.wallet_id === walletId) ||
    db.adjustments.some((item) => item.wallet_id === walletId) ||
    db.transfers.some((item) => item.from_wallet_id === walletId || item.to_wallet_id === walletId)
  if (used) throw new Error('Sumber dana masih digunakan transaksi dan tidak bisa dihapus.')
  db.wallets = db.wallets.filter((wallet) => wallet.id !== walletId)
  writeDb(db)
  notify()
}

/* ------------------------------- Kategori ------------------------------ */

export function addCategory(kind: Category['kind'], name: string) {
  const db = readDb()
  const clean = name.trim()
  if (!clean) throw new Error('Nama kategori wajib diisi.')
  if (db.categories.some((item) => item.kind === kind && item.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error('Kategori dengan nama itu sudah ada.')
  }
  db.categories.push({ id: uid('cat'), kind, name: clean, is_system: false })
  writeDb(db)
  notify()
}

export function updateCategory(id: string, patch: { name: string; kind?: Category['kind'] }) {
  const db = readDb()
  const category = db.categories.find((item) => item.id === id)
  if (!category) throw new Error('Kategori tidak ditemukan.')
  const name = patch.name.trim()
  if (!name) throw new Error('Nama kategori wajib diisi.')
  const kind = patch.kind ?? category.kind
  if (db.categories.some((item) => item.id !== id && item.kind === kind && item.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Kategori dengan nama itu sudah ada.')
  }
  db.categories = db.categories.map((item) => (item.id === id ? { ...item, name, kind } : item))
  db.transactions = db.transactions.map((tx) =>
    tx.category_id === id && tx.categories ? { ...tx, categories: { name, kind } } : tx,
  )
  db.budgets = db.budgets.map((budget) => (budget.category_id === id ? { ...budget } : budget))
  writeDb(db)
  notify()
}

export function deleteCategory(id: string) {
  const db = readDb()
  const category = db.categories.find((item) => item.id === id)
  if (!category) throw new Error('Kategori tidak ditemukan.')
  if (category.is_system) throw new Error('Kategori sistem tidak bisa dihapus.')
  if (db.transactions.some((tx) => tx.category_id === id)) throw new Error('Kategori masih dipakai transaksi.')
  db.budgets = db.budgets.filter((budget) => budget.category_id !== id)
  db.categories = db.categories.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

/* ------------------------------- Anggaran ------------------------------ */

export function addBudget(input: { category_id: string; month: string; amount: number }) {
  const db = readDb()
  if (!/^\d{4}-\d{2}$/.test(input.month)) throw new Error('Bulan anggaran tidak valid.')
  const amount = assertAmount(input.amount, 'Anggaran')
  if (!db.categories.some((item) => item.id === input.category_id && item.kind === 'expense')) {
    throw new Error('Pilih kategori pengeluaran.')
  }
  if (db.budgets.some((item) => item.category_id === input.category_id && item.month === input.month)) {
    throw new Error('Anggaran untuk kategori dan bulan ini sudah ada.')
  }
  db.budgets.push({ id: uid('budget'), category_id: input.category_id, month: input.month, amount, created_at: new Date().toISOString() })
  writeDb(db)
  notify()
}

export function updateBudget(id: string, patch: { category_id?: string; month?: string; amount?: number }) {
  const db = readDb()
  const budget = db.budgets.find((item) => item.id === id)
  if (!budget) throw new Error('Anggaran tidak ditemukan.')
  const next = { ...budget, ...patch }
  if (!/^\d{4}-\d{2}$/.test(next.month)) throw new Error('Bulan anggaran tidak valid.')
  next.amount = assertAmount(next.amount, 'Anggaran')
  if (db.budgets.some((item) => item.id !== id && item.category_id === next.category_id && item.month === next.month)) {
    throw new Error('Anggaran untuk kategori dan bulan ini sudah ada.')
  }
  db.budgets = db.budgets.map((item) => (item.id === id ? next : item))
  writeDb(db)
  notify()
}

export function deleteBudget(id: string) {
  const db = readDb()
  db.budgets = db.budgets.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

/* --------------------------- Target tabungan --------------------------- */

export function addGoal(input: {
  name: string
  target: number
  target_date: string
  wallet_id: string | null
  note: string | null
}) {
  const db = readDb()
  const name = input.name.trim()
  if (!name) throw new Error('Nama tujuan wajib diisi.')
  const target = assertAmount(input.target, 'Target')
  assertDate(input.target_date, 'Tanggal target')
  if (input.wallet_id) assertWallet(db, input.wallet_id)
  db.goals.push({
    id: uid('goal'),
    name,
    target,
    target_date: input.target_date,
    wallet_id: input.wallet_id,
    note: input.note?.trim() || null,
    created_at: new Date().toISOString(),
    completed_at: null,
  })
  writeDb(db)
  notify()
}

export function updateGoal(
  id: string,
  patch: Partial<{ name: string; target: number; target_date: string; wallet_id: string | null; note: string | null }>,
) {
  const db = readDb()
  const goal = db.goals.find((item) => item.id === id)
  if (!goal) throw new Error('Target tabungan tidak ditemukan.')
  const next = { ...goal, ...patch }
  if (!next.name?.trim()) throw new Error('Nama tujuan wajib diisi.')
  next.target = assertAmount(next.target, 'Target')
  assertDate(next.target_date, 'Tanggal target')
  db.goals = db.goals.map((item) => (item.id === id ? next : item))
  writeDb(db)
  notify()
}

export function deleteGoal(id: string) {
  const db = readDb()
  const ids = db.contributions.filter((item) => item.goal_id === id).map((item) => item.id)
  db.adjustments = db.adjustments.filter((item) => item.reason !== 'goal' || !ids.includes(item.ref_id))
  db.contributions = db.contributions.filter((item) => item.goal_id !== id)
  db.goals = db.goals.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

export function addGoalContribution(input: {
  goal_id: string
  amount: number
  occurred_at: string
  note: string | null
  wallet_id: string | null
  allow_correction?: boolean
}) {
  const db = readDb()
  const goal = db.goals.find((item) => item.id === input.goal_id)
  if (!goal) throw new Error('Target tabungan tidak ditemukan.')
  const raw = Number(input.amount)
  if (!Number.isFinite(raw) || raw === 0 || (!input.allow_correction && raw <= 0)) {
    throw new Error(input.allow_correction ? 'Nominal koreksi tidak valid.' : 'Nominal setoran harus lebih dari 0.')
  }
  const amount = raw
  assertDate(input.occurred_at, 'Tanggal setoran')
  const walletId = input.wallet_id || goal.wallet_id
  if (walletId) assertWallet(db, walletId)

  const contribution: GoalContribution = {
    id: uid('contrib'),
    goal_id: input.goal_id,
    amount,
    occurred_at: input.occurred_at,
    note: input.note?.trim() || null,
  }
  db.contributions.push(contribution)
  // Setoran dipindahkan dari sumber dana ke target (bukan pemasukan), jadi saldo tidak dihitung ganda.
  if (walletId) {
    db.adjustments.push({
      id: uid('adj'),
      wallet_id: walletId,
      amount: -amount,
      reason: 'goal',
      ref_id: contribution.id,
      occurred_at: input.occurred_at,
      note: `Setoran tabungan: ${goal.name}`,
    })
  }
  const saved = db.contributions.filter((item) => item.goal_id === goal.id).reduce((acc, item) => acc + Number(item.amount), 0)
  if (saved < 0) throw new Error('Koreksi membuat total tabungan menjadi negatif.')
  if (saved >= Number(goal.target) && !goal.completed_at) {
    goal.completed_at = new Date().toISOString()
    addNotification(db, 'Target tercapai', `Target “${goal.name}” sudah tercapai. Selamat!`, 'goal')
  }
  writeDb(db)
  notify()
}

export function deleteGoalContribution(id: string) {
  const db = readDb()
  const contribution = db.contributions.find((item) => item.id === id)
  if (!contribution) throw new Error('Setoran tidak ditemukan.')
  db.adjustments = db.adjustments.filter((item) => item.reason !== 'goal' || item.ref_id !== id)
  db.contributions = db.contributions.filter((item) => item.id !== id)
  const goal = db.goals.find((item) => item.id === contribution.goal_id)
  if (goal) {
    const saved = db.contributions.filter((item) => item.goal_id === goal.id).reduce((acc, item) => acc + Number(item.amount), 0)
    if (saved < Number(goal.target)) goal.completed_at = null
  }
  writeDb(db)
  notify()
}

/* ------------------------------- Transfer ------------------------------ */

export function addTransfer(input: {
  from_wallet_id: string
  to_wallet_id: string
  amount: number
  occurred_at: string
  note: string | null
}) {
  const db = readDb()
  const amount = assertAmount(input.amount, 'Nominal transfer')
  assertDate(input.occurred_at, 'Tanggal transfer')
  assertWallet(db, input.from_wallet_id)
  assertWallet(db, input.to_wallet_id)
  if (input.from_wallet_id === input.to_wallet_id) throw new Error('Sumber dan tujuan transfer harus berbeda.')

  const transfer: Transfer = {
    id: uid('trf'),
    from_wallet_id: input.from_wallet_id,
    to_wallet_id: input.to_wallet_id,
    amount,
    occurred_at: input.occurred_at,
    note: input.note?.trim() || null,
  }
  db.transfers.push(transfer)
  const at = input.occurred_at
  db.adjustments.push({
    id: uid('adj'),
    wallet_id: input.from_wallet_id,
    amount: -amount,
    reason: 'transfer',
    ref_id: transfer.id,
    occurred_at: at,
    note: 'Transfer keluar',
  })
  db.adjustments.push({
    id: uid('adj'),
    wallet_id: input.to_wallet_id,
    amount,
    reason: 'transfer',
    ref_id: transfer.id,
    occurred_at: at,
    note: 'Transfer masuk',
  })
  writeDb(db)
  notify()
}

export function deleteTransfer(id: string) {
  const db = readDb()
  db.transfers = db.transfers.filter((item) => item.id !== id)
  db.adjustments = db.adjustments.filter((item) => item.reason !== 'transfer' || item.ref_id !== id)
  writeDb(db)
  notify()
}

/* --------------------------- Tagihan & utang --------------------------- */

export function addBill(input: {
  name: string
  amount: number
  due_date: string
  category_id: string | null
  wallet_id: string | null
  note: string | null
  reminder_days: number
}) {
  const db = readDb()
  const name = input.name.trim()
  if (!name) throw new Error('Nama tagihan wajib diisi.')
  const amount = assertAmount(input.amount, 'Nominal tagihan')
  assertDate(input.due_date, 'Tanggal jatuh tempo')
  if (input.wallet_id) assertWallet(db, input.wallet_id)
  db.bills.push({
    id: uid('bill'),
    name,
    amount,
    due_date: input.due_date.slice(0, 10),
    category_id: input.category_id,
    wallet_id: input.wallet_id,
    status: 'unpaid',
    paid_at: null,
    transaction_id: null,
    note: input.note?.trim() || null,
    reminder_days: Number(input.reminder_days) || 3,
  })
  writeDb(db)
  notify()
}

export function updateBill(id: string, patch: Partial<{
  name: string
  amount: number
  due_date: string
  category_id: string | null
  wallet_id: string | null
  note: string | null
  reminder_days: number
}>) {
  const db = readDb()
  const bill = db.bills.find((item) => item.id === id)
  if (!bill) throw new Error('Tagihan tidak ditemukan.')
  const next = { ...bill, ...patch }
  if (!next.name.trim()) throw new Error('Nama tagihan wajib diisi.')
  next.amount = assertAmount(next.amount, 'Nominal tagihan')
  assertDate(next.due_date, 'Tanggal jatuh tempo')
  db.bills = db.bills.map((item) => (item.id === id ? { ...next, due_date: next.due_date.slice(0, 10) } : item))
  writeDb(db)
  notify()
}

export function deleteBill(id: string) {
  const db = readDb()
  const bill = db.bills.find((item) => item.id === id)
  if (!bill) throw new Error('Tagihan tidak ditemukan.')
  if (bill.transaction_id) db.transactions = db.transactions.filter((tx) => tx.id !== bill.transaction_id)
  db.bills = db.bills.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

/** Membayar tagihan: membuat satu transaksi pengeluaran, tanpa pencatatan ganda. */
export function payBill(id: string, walletId: string, paidAt?: string) {
  const db = readDb()
  const bill = db.bills.find((item) => item.id === id)
  if (!bill) throw new Error('Tagihan tidak ditemukan.')
  if (bill.status === 'paid') throw new Error('Tagihan ini sudah dibayar.')
  const wallet = walletId || bill.wallet_id
  if (!wallet) throw new Error('Pilih sumber dana untuk pembayaran.')
  assertWallet(db, wallet)
  const categoryId = bill.category_id || db.categories.find((item) => item.kind === 'expense')?.id
  if (!categoryId) throw new Error('Kategori pengeluaran tidak ditemukan.')
  const category = db.categories.find((item) => item.id === categoryId)!
  const date = assertDate(paidAt ?? new Date().toISOString(), 'Tanggal pembayaran')

  const tx: Transaction = {
    id: uid('tx-bill'),
    type: 'expense',
    amount: Number(bill.amount),
    occurred_at: date,
    note: `Pembayaran tagihan: ${bill.name}`,
    category_id: categoryId,
    wallet_id: wallet,
    categories: { name: category.name, kind: category.kind },
    wallets: { name: db.wallets.find((item) => item.id === wallet)!.name },
    source: 'bill',
  }
  db.transactions.push(tx)
  bill.status = 'paid'
  bill.paid_at = date
  bill.transaction_id = tx.id
  db.transactions.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
  writeDb(db)
  notify()
}

export function markBillUnpaid(id: string) {
  const db = readDb()
  const bill = db.bills.find((item) => item.id === id)
  if (!bill) throw new Error('Tagihan tidak ditemukan.')
  if (bill.transaction_id) db.transactions = db.transactions.filter((tx) => tx.id !== bill.transaction_id)
  bill.status = 'unpaid'
  bill.paid_at = null
  bill.transaction_id = null
  writeDb(db)
  notify()
}

export function addDebt(input: {
  kind: Debt['kind']
  person: string
  amount: number
  transaction_date: string
  due_date: string
  note: string | null
}) {
  const db = readDb()
  const person = input.person.trim()
  if (!person) throw new Error('Nama pihak wajib diisi.')
  const amount = assertAmount(input.amount, 'Nominal')
  assertDate(input.transaction_date, 'Tanggal transaksi')
  assertDate(input.due_date, 'Tanggal jatuh tempo')
  db.debts.push({
    id: uid('debt'),
    kind: input.kind,
    person,
    amount,
    transaction_date: input.transaction_date.slice(0, 10),
    due_date: input.due_date.slice(0, 10),
    note: input.note?.trim() || null,
    created_at: new Date().toISOString(),
  })
  writeDb(db)
  notify()
}

export function updateDebt(id: string, patch: Partial<{
  kind: Debt['kind']
  person: string
  amount: number
  transaction_date: string
  due_date: string
  note: string | null
}>) {
  const db = readDb()
  const debt = db.debts.find((item) => item.id === id)
  if (!debt) throw new Error('Data utang/piutang tidak ditemukan.')
  const next = { ...debt, ...patch }
  if (!next.person.trim()) throw new Error('Nama pihak wajib diisi.')
  next.amount = assertAmount(next.amount, 'Nominal')
  db.debts = db.debts.map((item) => (item.id === id ? { ...next, transaction_date: next.transaction_date.slice(0, 10), due_date: next.due_date.slice(0, 10) } : item))
  writeDb(db)
  notify()
}

export function deleteDebt(id: string) {
  const db = readDb()
  const paymentIds = db.debtPayments.filter((item) => item.debt_id === id).map((item) => item.id)
  db.adjustments = db.adjustments.filter(
    (item) => !['debt', 'receivable'].includes(item.reason) || !paymentIds.includes(item.ref_id),
  )
  db.debtPayments = db.debtPayments.filter((item) => item.debt_id !== id)
  db.debts = db.debts.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

export function addDebtPayment(input: {
  debt_id: string
  amount: number
  occurred_at: string
  wallet_id: string
  note: string | null
}) {
  const db = readDb()
  const debt = db.debts.find((item) => item.id === input.debt_id)
  if (!debt) throw new Error('Data utang/piutang tidak ditemukan.')
  const amount = assertAmount(input.amount, 'Nominal pembayaran')
  assertDate(input.occurred_at, 'Tanggal pembayaran')
  assertWallet(db, input.wallet_id)
  const paid = db.debtPayments.filter((item) => item.debt_id === debt.id).reduce((acc, item) => acc + Number(item.amount), 0)
  if (paid + amount > Number(debt.amount)) throw new Error('Nominal melebihi sisa utang/piutang.')

  const payment: DebtPayment = {
    id: uid('dpay'),
    debt_id: debt.id,
    amount,
    occurred_at: input.occurred_at,
    note: input.note?.trim() || null,
  }
  db.debtPayments.push(payment)
  db.adjustments.push({
    id: uid('adj'),
    wallet_id: input.wallet_id,
    amount: debt.kind === 'debt' ? -amount : amount,
    reason: debt.kind === 'debt' ? 'debt' : 'receivable',
    ref_id: payment.id,
    occurred_at: input.occurred_at,
    note: `${debt.kind === 'debt' ? 'Pembayaran utang' : 'Penerimaan piutang'}: ${debt.person}`,
  })
  writeDb(db)
  notify()
}

export function deleteDebtPayment(id: string) {
  const db = readDb()
  db.debtPayments = db.debtPayments.filter((item) => item.id !== id)
  db.adjustments = db.adjustments.filter(
    (item) => !['debt', 'receivable'].includes(item.reason) || item.ref_id !== id,
  )
  writeDb(db)
  notify()
}

/* ------------------------- Transaksi berulang -------------------------- */

export function addRecurring(input: Omit<RecurringRule, 'id' | 'active' | 'created_at' | 'skip_periods'> & { active?: boolean }) {
  const db = readDb()
  assertAmount(input.amount)
  assertDate(input.start_date, 'Tanggal mulai')
  assertWallet(db, input.wallet_id)
  const category = db.categories.find((item) => item.id === input.category_id)
  if (!category || category.kind !== input.type) throw new Error('Kategori tidak sesuai dengan jenis transaksi.')
  db.recurring.push({
    ...input,
    id: uid('rec'),
    active: input.active ?? true,
    created_at: new Date().toISOString(),
    skip_periods: [],
  })
  writeDb(db)
  notify()
}

export function updateRecurring(id: string, patch: Partial<Omit<RecurringRule, 'id' | 'created_at'>>) {
  const db = readDb()
  const rule = db.recurring.find((item) => item.id === id)
  if (!rule) throw new Error('Jadwal tidak ditemukan.')
  const next = { ...rule, ...patch }
  assertAmount(next.amount)
  assertDate(next.start_date, 'Tanggal mulai')
  db.recurring = db.recurring.map((item) => (item.id === id ? next : item))
  writeDb(db)
  notify()
}

export function toggleRecurring(id: string) {
  const db = readDb()
  db.recurring = db.recurring.map((item) => (item.id === id ? { ...item, active: !item.active } : item))
  writeDb(db)
  notify()
}

export function deleteRecurring(id: string) {
  const db = readDb()
  db.recurring = db.recurring.filter((item) => item.id !== id)
  writeDb(db)
  notify()
}

/* -------------------- Pengaturan, akun, notifikasi --------------------- */

export function updateSettings(patch: Partial<AppSettings>) {
  const db = readDb()
  db.settings = { ...db.settings, ...patch }
  if (patch.fullName) db.account.fullName = patch.fullName
  writeDb(db)
  notify()
}

export function updateAccount(patch: { fullName?: string; email?: string; currentPassword?: string; newPassword?: string }) {
  const db = readDb()
  const previousEmail = db.account.email
  if (patch.fullName?.trim()) {
    db.account.fullName = patch.fullName.trim()
    db.settings.fullName = db.account.fullName
  }
  if (patch.email?.trim()) {
    const email = patch.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email tidak valid.')
    db.account.email = email
  }
  if (patch.newPassword) {
    if (patch.currentPassword !== db.account.password) throw new Error('Kata sandi saat ini salah.')
    if (patch.newPassword.length < 6) throw new Error('Kata sandi baru minimal 6 karakter.')
    db.account.password = patch.newPassword
  }
  if (db.account.email !== previousEmail && typeof window !== 'undefined') {
    window.localStorage.removeItem(accountKey(previousEmail))
  }
  writeDb(db)
  const session = getSession()
  if (session) {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ email: db.account.email, fullName: db.account.fullName }),
    )
  }
  setSessionCookie(db.account.email)
  notify()
}

function setSessionCookie(email: string) {
  if (typeof document === 'undefined') return
  document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(email)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`
}

export function loginLocal(email: string, password: string): { ok: boolean; error?: string } {
  const cleanEmail = email.trim().toLowerCase()
  // Email demo lama tetap diterima agar pengguna lama tidak terkunci.
  const loginEmail = cleanEmail === LEGACY_DEMO_EMAIL ? DEMO_EMAIL : cleanEmail
  ensureDemoAccount()
  const db = findStoredDb(loginEmail)
  if (!db || db.account.password !== password) {
    return { ok: false, error: 'Email atau kata sandi salah.' }
  }
  writeDb(db)
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({ email: db.account.email, fullName: db.account.fullName }))
  }
  setSessionCookie(db.account.email)
  notify()
  return { ok: true }
}

export function registerLocal(email: string, password: string, fullName: string): { ok: boolean; error?: string } {
  const cleanEmail = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { ok: false, error: 'Format email tidak valid.' }
  if (password.length < 6) return { ok: false, error: 'Kata sandi minimal 6 karakter.' }
  ensureDemoAccount()
  if (findStoredDb(cleanEmail)) {
    return { ok: false, error: 'Email sudah terdaftar. Silakan masuk dengan email tersebut.' }
  }
  // Akun baru mendapat data kosong miliknya sendiri dan belum langsung masuk.
  const db = seedDb()
  db.account = { email: cleanEmail, password, fullName: fullName.trim() || cleanEmail.split('@')[0] }
  db.settings.fullName = db.account.fullName
  addNotification(db, 'Akun berhasil dibuat', 'Notifikasi akun Anvora Anda tersimpan di menu Notifikasi. Silakan masuk dengan kata sandi yang Anda buat.', 'system')
  saveAccountDb(db)
  notify()
  return { ok: true }
}

export function getSession(): LocalSession | null {
  const session = readSessionUnsafe()
  if (!session) return null
  if (!findStoredDb(session.email)) return null
  return session
}

export function logoutLocal() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(SESSION_KEY)
    LEGACY_SESSION_KEYS.forEach((key) => window.localStorage.removeItem(key))
    document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`
  }
  notify()
}

export function markNotificationRead(id: string) {
  const db = readDb()
  db.notifications = db.notifications.map((item) => (item.id === id ? { ...item, read: true } : item))
  writeDb(db)
  notify()
}

export function markAllNotificationsRead() {
  const db = readDb()
  db.notifications = db.notifications.map((item) => ({ ...item, read: true }))
  writeDb(db)
  notify()
}

export function clearNotifications() {
  const db = readDb()
  db.notifications = []
  writeDb(db)
  notify()
}

export function exportData(): string {
  return JSON.stringify(readDb(), null, 2)
}

export function importData(json: string) {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('File backup tidak valid.')
  }
  const db = normalize(parsed as Partial<LocalDb>)
  if (!db.account?.email || !Array.isArray(db.transactions)) throw new Error('Format backup tidak dikenali.')
  writeDb(db)
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ email: db.account.email, fullName: db.account.fullName }),
    )
  }
  setSessionCookie(db.account.email)
  notify()
}

export function resetLocalData() {
  if (typeof window !== 'undefined') {
    const active = readDb()
    window.localStorage.removeItem(accountKey(active.account.email))
    window.localStorage.removeItem(DB_KEY)
    LEGACY_KEYS.forEach((key) => window.localStorage.removeItem(key))
    window.localStorage.removeItem(SESSION_KEY)
    LEGACY_SESSION_KEYS.forEach((key) => window.localStorage.removeItem(key))
    document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`
    ensureDemoAccount()
  }
  notify()
}
