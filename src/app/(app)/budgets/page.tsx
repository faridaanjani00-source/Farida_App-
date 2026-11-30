'use client'

import { type FormEvent, useState } from 'react'
import { formatRupiah, monthKey, monthLabel, parseRupiah } from '@/lib/format'
import { addBudget, deleteBudget, updateBudget } from '@/lib/local-store'
import { getBudgetUsage } from '@/lib/selectors'
import type { BudgetUsage } from '@/lib/types'
import { useFinanceData, type FinanceData } from '@/lib/use-finance-data'

type Draft = {
  category_id: string
  month: string
  amount: string
}

const statusInfo: Record<BudgetUsage['status'], { label: string; color: string; background: string }> = {
  aman: { label: 'Aman', color: '#15803d', background: '#f0fdf4' },
  peringatan: { label: 'Peringatan 75%', color: '#b45309', background: '#fffbeb' },
  kritis: { label: 'Kritis 90%', color: '#c2410c', background: '#fff7ed' },
  penuh: { label: 'Penuh 100%', color: '#be123c', background: '#fff1f2' },
  lebih: { label: 'Melebihi anggaran', color: '#9f1239', background: '#ffe4e6' },
}

export default function BudgetsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return <BudgetsContent data={data} />
}

function BudgetsContent({ data }: { data: FinanceData }) {
  const expenseCategories = data.categories.filter((category) => category.kind === 'expense')
  const currentMonth = monthKey(new Date())

  const [month, setMonth] = useState(currentMonth)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({
    category_id: expenseCategories[0]?.id ?? '',
    month: currentMonth,
    amount: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // data.budgetUsage adalah usage bulan berjalan; bulan lain dihitung dengan selector yang sama.
  const usage =
    month === currentMonth
      ? data.budgetUsage
      : getBudgetUsage(data.budgets, data.transactions, data.categories, month)

  const totalBudget = usage.reduce((acc, item) => acc + Number(item.amount), 0)
  const totalUsed = usage.reduce((acc, item) => acc + Number(item.used), 0)
  const totalRemaining = totalBudget - totalUsed
  const warnings = usage.filter((item) => item.percent >= 75)

  function resetForm(nextMonth: string) {
    setEditingId(null)
    setDraft({ category_id: expenseCategories[0]?.id ?? '', month: nextMonth, amount: '' })
  }

  function startEdit(item: BudgetUsage) {
    setError(null)
    setSuccess(null)
    setEditingId(item.id)
    setDraft({ category_id: item.category_id, month: item.month, amount: String(item.amount) })
    setMonth(item.month)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    const payload = {
      category_id: draft.category_id,
      month: draft.month,
      amount: parseRupiah(draft.amount),
    }

    try {
      if (editingId) {
        updateBudget(editingId, payload)
        setSuccess('Anggaran berhasil diperbarui.')
      } else {
        addBudget(payload)
        setSuccess('Anggaran berhasil ditambahkan.')
      }
      setMonth(draft.month)
      resetForm(draft.month)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan anggaran.')
    }
  }

  function handleDelete(item: BudgetUsage) {
    if (!window.confirm(`Hapus anggaran ${item.category_name} untuk ${monthLabel(item.month)}?`)) return
    setError(null)
    setSuccess(null)
    try {
      deleteBudget(item.id)
      setSuccess('Anggaran berhasil dihapus.')
      if (editingId === item.id) resetForm(month)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus anggaran.')
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Anggaran Bulanan</h1>
        <p>Atur batas pengeluaran per kategori dan pantau pemakaiannya setiap bulan.</p>
      </header>

      <div className="grid stats">
        <div className="card">
          <div className="stat-label">Total anggaran</div>
          <div className="stat-value">{formatRupiah(totalBudget)}</div>
          <div className="stat-hint">{monthLabel(month)}</div>
        </div>
        <div className="card">
          <div className="stat-label">Terpakai</div>
          <div className="stat-value expense">{formatRupiah(totalUsed)}</div>
          <div className="stat-hint">Dari transaksi pengeluaran bulan ini</div>
        </div>
        <div className="card">
          <div className="stat-label">Sisa anggaran</div>
          <div className="stat-value" style={{ color: totalRemaining < 0 ? '#be123c' : '#15803d' }}>
            {formatRupiah(totalRemaining)}
          </div>
          <div className="stat-hint">{totalBudget > 0 ? `${((totalUsed / totalBudget) * 100).toFixed(1)}% terpakai` : 'Belum ada anggaran'}</div>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="message error" style={{ marginTop: 18 }}>
          <strong>Perlu perhatian:</strong>{' '}
          {warnings.map((item) => `${item.category_name} ${item.percent.toFixed(0)}% (${statusInfo[item.status].label})`).join(' · ')}
        </div>
      )}

      <section className="card form-card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>{editingId ? 'Ubah anggaran' : 'Tambah anggaran'}</h2>
          <span className="stat-hint">Pilih kategori pengeluaran dan bulan</span>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="budget-category">Kategori pengeluaran</label>
              <select
                id="budget-category"
                value={draft.category_id}
                onChange={(event) => setDraft({ ...draft, category_id: event.target.value })}
                required
              >
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="budget-month">Bulan</label>
              <input
                id="budget-month"
                type="month"
                value={draft.month}
                onChange={(event) => setDraft({ ...draft, month: event.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="budget-amount">Nominal anggaran</label>
              <input
                id="budget-amount"
                inputMode="numeric"
                placeholder="Rp 2.000.000,-"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                required
              />
            </div>
          </div>

          {error && <div className="message error" style={{ marginTop: 14 }}>{error}</div>}
          {success && <div className="message success" style={{ marginTop: 14 }}>{success}</div>}

          <div className="form-actions">
            <button className="button" type="submit" disabled={!expenseCategories.length}>
              {editingId ? 'Simpan perubahan' : 'Tambah anggaran'}
            </button>
            {editingId && (
              <button className="button secondary" type="button" onClick={() => resetForm(month)}>
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Rincian anggaran</h2>
          <div className="filters">
            <label className="stat-hint" htmlFor="budget-filter-month">Bulan ditampilkan</label>
            <input
              id="budget-filter-month"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </div>
        </div>

        {usage.length === 0 ? (
          <div className="empty-state">
            Belum ada anggaran untuk {monthLabel(month)}. Tambahkan anggaran pertama Anda melalui form di atas.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Anggaran</th>
                  <th>Terpakai</th>
                  <th>Sisa</th>
                  <th style={{ minWidth: 160 }}>Penggunaan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((item) => {
                  const info = statusInfo[item.status]
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.category_name}</strong>
                        <div className="stat-hint">{monthLabel(item.month)}</div>
                      </td>
                      <td>{formatRupiah(item.amount)}</td>
                      <td className="amount expense">{formatRupiah(item.used)}</td>
                      <td style={{ color: item.remaining < 0 ? '#be123c' : undefined }}>
                        {formatRupiah(item.remaining)}
                      </td>
                      <td>
                        <div
                          className="progress"
                          style={{
                            background: info.background,
                            borderLeft: item.percent >= 75 ? `3px solid ${info.color}` : undefined,
                          }}
                        >
                          <div
                            className="progress-bar"
                            style={{ width: `${Math.min(item.percent, 100)}%`, background: info.color }}
                          />
                        </div>
                        <div className="stat-hint" style={{ color: info.color, fontWeight: 700 }}>
                          {item.percent.toFixed(1)}%
                        </div>
                      </td>
                      <td>
                        <span className="badge soft" style={{ background: info.background, color: info.color }}>
                          {info.label}
                        </span>
                      </td>
                      <td>
                        <div className="actions">
                          <button className="button secondary" type="button" onClick={() => startEdit(item)}>
                            Edit
                          </button>
                          <button className="button danger" type="button" onClick={() => handleDelete(item)}>
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
