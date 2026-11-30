'use client'

import { type FormEvent, useState } from 'react'
import { formatDateTime, formatRupiah, parseRupiah } from '@/lib/format'
import {
  addBill,
  deleteBill,
  markBillUnpaid,
  payBill,
  updateBill,
} from '@/lib/local-store'
import type { Bill } from '@/lib/types'
import { useFinanceData, type FinanceData } from '@/lib/use-finance-data'

type Draft = {
  name: string
  amount: string
  due_date: string
  category_id: string
  wallet_id: string
  note: string
  reminder_days: string
}

function daysUntil(dueDate: string): number {
  const today = new Date().toISOString().slice(0, 10)
  const start = new Date(`${today}T00:00:00Z`).getTime()
  const end = new Date(`${dueDate}T00:00:00Z`).getTime()
  return Math.round((end - start) / 86_400_000)
}

function dueLabel(bill: Bill): { text: string; color: string; background: string } {
  const days = daysUntil(bill.due_date)
  if (days < 0) return { text: `Terlambat ${Math.abs(days)} hari`, color: '#be123c', background: '#fff1f2' }
  if (days === 0) return { text: 'Jatuh tempo hari ini', color: '#c2410c', background: '#fff7ed' }
  if (days <= bill.reminder_days) return { text: `${days} hari lagi`, color: '#b45309', background: '#fffbeb' }
  return { text: `${days} hari lagi`, color: '#15803d', background: '#f0fdf4' }
}

export default function BillsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return <BillsContent data={data} />
}

function BillsContent({ data }: { data: FinanceData }) {
  const today = new Date().toISOString().slice(0, 10)
  const expenseCategories = data.categories.filter((category) => category.kind === 'expense')

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({
    name: '',
    amount: '',
    due_date: today,
    category_id: expenseCategories[0]?.id ?? '',
    wallet_id: data.wallets[0]?.id ?? '',
    note: '',
    reminder_days: '3',
  })
  const [payWallets, setPayWallets] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      data.bills.map((bill) => [bill.id, bill.wallet_id ?? data.wallets[0]?.id ?? '']),
    ),
  )
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const unpaid = data.bills
    .filter((bill) => bill.status === 'unpaid')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
  const paid = data.bills
    .filter((bill) => bill.status === 'paid')
    .sort((a, b) => (b.paid_at ?? '').localeCompare(a.paid_at ?? ''))
  const billAlerts = data.alerts.filter((alert) => alert.kind === 'bill')
  const totalUnpaid = unpaid.reduce((acc, bill) => acc + Number(bill.amount), 0)

  function resetForm() {
    setEditingId(null)
    setDraft({
      name: '',
      amount: '',
      due_date: today,
      category_id: expenseCategories[0]?.id ?? '',
      wallet_id: data.wallets[0]?.id ?? '',
      note: '',
      reminder_days: '3',
    })
  }

  function startEdit(bill: Bill) {
    setError(null)
    setSuccess(null)
    setEditingId(bill.id)
    setDraft({
      name: bill.name,
      amount: String(bill.amount),
      due_date: bill.due_date,
      category_id: bill.category_id ?? '',
      wallet_id: bill.wallet_id ?? '',
      note: bill.note ?? '',
      reminder_days: String(bill.reminder_days),
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    const payload = {
      name: draft.name.trim(),
      amount: parseRupiah(draft.amount),
      due_date: draft.due_date,
      category_id: draft.category_id || null,
      wallet_id: draft.wallet_id || null,
      note: draft.note.trim() || null,
      reminder_days: Number(draft.reminder_days) || 0,
    }

    try {
      if (editingId) {
        updateBill(editingId, payload)
        setSuccess('Tagihan berhasil diperbarui.')
      } else {
        addBill(payload)
        setSuccess('Tagihan berhasil ditambahkan.')
      }
      resetForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan tagihan.')
    }
  }

  function handleDelete(bill: Bill) {
    if (!window.confirm(`Hapus tagihan “${bill.name}”?`)) return
    setError(null)
    setSuccess(null)
    try {
      deleteBill(bill.id)
      setSuccess('Tagihan berhasil dihapus.')
      if (editingId === bill.id) resetForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus tagihan.')
    }
  }

  function handlePay(bill: Bill) {
    const walletId = payWallets[bill.id] ?? bill.wallet_id ?? data.wallets[0]?.id ?? ''
    if (!walletId) {
      setError('Pilih sumber dana untuk pembayaran tagihan.')
      return
    }
    setError(null)
    setSuccess(null)
    try {
      payBill(bill.id, walletId, new Date().toISOString())
      setSuccess(`Tagihan “${bill.name}” berhasil dibayar. Pengeluaran otomatis tercatat.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal membayar tagihan.')
    }
  }

  function handleUnpay(bill: Bill) {
    if (!window.confirm(`Batalkan pembayaran tagihan “${bill.name}”? Transaksi pengeluaran terkait akan dihapus.`)) return
    setError(null)
    setSuccess(null)
    try {
      markBillUnpaid(bill.id)
      setSuccess('Pembayaran tagihan dibatalkan.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal membatalkan pembayaran.')
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Tagihan &amp; Pengingat</h1>
        <p>Catat tagihan yang harus dibayar dan pantau jatuh temponya.</p>
      </header>

      <div className="grid stats">
        <div className="card">
          <div className="stat-label">Belum dibayar</div>
          <div className="stat-value expense">{formatRupiah(totalUnpaid)}</div>
          <div className="stat-hint">{unpaid.length} tagihan aktif</div>
        </div>
        <div className="card">
          <div className="stat-label">Sudah dibayar</div>
          <div className="stat-value income">{paid.length} tagihan</div>
          <div className="stat-hint">Pembayaran otomatis tercatat sebagai pengeluaran</div>
        </div>
        <div className="card">
          <div className="stat-label">Pengingat aktif</div>
          <div className="stat-value">{billAlerts.length}</div>
          <div className="stat-hint">Berdasarkan hari pengingat tiap tagihan</div>
        </div>
      </div>

      {billAlerts.length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="section-title">
            <h2>Pengingat tagihan</h2>
            <span className="badge soft">{billAlerts.length} pengingat</span>
          </div>
          <div className="stack">
            {billAlerts.map((alert) => (
              <div
                className="alert"
                key={alert.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: alert.title.includes('Terlambat') ? '#fff1f2' : '#fffbeb',
                }}
              >
                <strong>{alert.title}</strong>
                <div className="stat-hint">{alert.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="message error" style={{ marginTop: 18 }}>{error}</div>}
      {success && !error && <div className="message success" style={{ marginTop: 18 }}>{success}</div>}

      <section className="card form-card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>{editingId ? 'Ubah tagihan' : 'Tambah tagihan'}</h2>
          <span className="stat-hint">Pembayaran dibuatkan transaksi pengeluaran otomatis</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="bill-name">Nama tagihan</label>
              <input
                id="bill-name"
                placeholder="Contoh: Listrik PLN"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="bill-amount">Nominal</label>
              <input
                id="bill-amount"
                inputMode="numeric"
                placeholder="Rp 500.000,-"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="bill-due">Jatuh tempo</label>
              <input
                id="bill-due"
                type="date"
                value={draft.due_date}
                onChange={(event) => setDraft({ ...draft, due_date: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="bill-category">Kategori pengeluaran</label>
              <select
                id="bill-category"
                value={draft.category_id}
                onChange={(event) => setDraft({ ...draft, category_id: event.target.value })}
              >
                <option value="">Gunakan kategori default</option>
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bill-wallet">Sumber dana pembayaran</label>
              <select
                id="bill-wallet"
                value={draft.wallet_id}
                onChange={(event) => setDraft({ ...draft, wallet_id: event.target.value })}
              >
                <option value="">Pilih saat pembayaran</option>
                {data.wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bill-reminder">Pengingat (hari sebelum jatuh tempo)</label>
              <input
                id="bill-reminder"
                type="number"
                min={0}
                max={365}
                value={draft.reminder_days}
                onChange={(event) => setDraft({ ...draft, reminder_days: event.target.value })}
              />
            </div>
            <div className="field full">
              <label htmlFor="bill-note">Catatan (opsional)</label>
              <textarea
                id="bill-note"
                maxLength={500}
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              {editingId ? 'Simpan perubahan' : 'Tambah tagihan'}
            </button>
            {editingId && (
              <button className="button secondary" type="button" onClick={resetForm}>Batal</button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Tagihan terdekat &amp; belum dibayar</h2>
          <span className="badge soft">{unpaid.length} tagihan</span>
        </div>

        {unpaid.length === 0 ? (
          <div className="empty-state">Semua tagihan sudah dibayar. Tambahkan tagihan baru jika diperlukan.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tagihan</th>
                  <th>Nominal</th>
                  <th>Jatuh tempo</th>
                  <th>Status</th>
                  <th>Sumber dana</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {unpaid.map((bill) => {
                  const info = dueLabel(bill)
                  return (
                    <tr key={bill.id}>
                      <td>
                        <strong>{bill.name}</strong>
                        {bill.note && <div className="note">{bill.note}</div>}
                      </td>
                      <td className="amount expense">{formatRupiah(bill.amount)}</td>
                      <td>{bill.due_date}</td>
                      <td>
                        <span className="badge soft" style={{ background: info.background, color: info.color }}>
                          {info.text}
                        </span>
                        <div className="stat-hint">Pengingat {bill.reminder_days} hari</div>
                      </td>
                      <td>
                        <select
                          aria-label={`Sumber dana untuk ${bill.name}`}
                          value={payWallets[bill.id] ?? bill.wallet_id ?? ''}
                          onChange={(event) =>
                            setPayWallets((current) => ({ ...current, [bill.id]: event.target.value }))
                          }
                        >
                          <option value="">Pilih sumber dana</option>
                          {data.wallets.map((wallet) => (
                            <option key={wallet.id} value={wallet.id}>
                              {wallet.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="actions">
                          <button className="button" type="button" onClick={() => handlePay(bill)}>Bayar</button>
                          <button className="button secondary" type="button" onClick={() => startEdit(bill)}>Edit</button>
                          <button className="button danger" type="button" onClick={() => handleDelete(bill)}>Hapus</button>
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

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Riwayat tagihan dibayar</h2>
          <span className="badge soft">{paid.length} tagihan</span>
        </div>

        {paid.length === 0 ? (
          <div className="empty-state">Belum ada tagihan yang dibayar.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tagihan</th>
                  <th>Nominal</th>
                  <th>Dibayar pada</th>
                  <th>Sumber dana</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paid.map((bill) => {
                  const transaction = data.transactions.find((item) => item.id === bill.transaction_id)
                  return (
                    <tr key={bill.id}>
                      <td>
                        <strong>{bill.name}</strong>
                        <div className="stat-hint">Jatuh tempo {bill.due_date}</div>
                      </td>
                      <td>{formatRupiah(bill.amount)}</td>
                      <td>{bill.paid_at ? formatDateTime(bill.paid_at) : '-'}</td>
                      <td>{transaction?.wallets?.name ?? '-'}</td>
                      <td>
                        <span className="badge soft" style={{ background: '#dcfce7', color: '#15803d' }}>
                          Lunas
                        </span>
                      </td>
                      <td>
                        <div className="actions">
                          <button className="button secondary" type="button" onClick={() => handleUnpay(bill)}>
                            Batalkan pembayaran
                          </button>
                          <button className="button secondary" type="button" onClick={() => startEdit(bill)}>Edit</button>
                          <button className="button danger" type="button" onClick={() => handleDelete(bill)}>Hapus</button>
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
