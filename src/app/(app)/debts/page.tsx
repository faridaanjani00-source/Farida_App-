'use client'

import { type FormEvent, useState } from 'react'
import {
  dateTimeLocalToIso,
  formatDateTime,
  formatRupiah,
  parseRupiah,
  toDateTimeLocal,
} from '@/lib/format'
import {
  addDebt,
  addDebtPayment,
  deleteDebt,
  deleteDebtPayment,
  updateDebt,
} from '@/lib/local-store'
import type { DebtKind, DebtPayment, DebtProgress } from '@/lib/types'
import { useFinanceData, type FinanceData } from '@/lib/use-finance-data'

type Draft = {
  kind: DebtKind
  person: string
  amount: string
  transaction_date: string
  due_date: string
  note: string
}

type PaymentDraft = {
  amount: string
  occurred_at: string
  wallet_id: string
  note: string
}

const statusInfo: Record<DebtProgress['status'], { label: string; color: string; background: string }> = {
  lunas: { label: 'Lunas', color: '#15803d', background: '#dcfce7' },
  'belum lunas': { label: 'Belum lunas', color: '#b45309', background: '#fffbeb' },
  'jatuh tempo': { label: 'Jatuh tempo', color: '#be123c', background: '#fff1f2' },
}

export default function DebtsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return <DebtsContent data={data} />
}

function DebtsContent({ data }: { data: FinanceData }) {
  const today = new Date().toISOString().slice(0, 10)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({
    kind: 'debt',
    person: '',
    amount: '',
    transaction_date: today,
    due_date: today,
    note: '',
  })
  const [paymentDebtId, setPaymentDebtId] = useState<string | null>(null)
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft>({
    amount: '',
    occurred_at: toDateTimeLocal(new Date().toISOString()),
    wallet_id: data.wallets[0]?.id ?? '',
    note: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const items = data.debtProgress
  const debts = items.filter((item) => item.kind === 'debt')
  const receivables = items.filter((item) => item.kind === 'receivable')
  const totalDebt = debts.reduce((acc, item) => acc + Number(item.amount), 0)
  const debtRemaining = debts.reduce((acc, item) => acc + Number(item.remaining), 0)
  const totalReceivable = receivables.reduce((acc, item) => acc + Number(item.amount), 0)
  const receivableRemaining = receivables.reduce((acc, item) => acc + Number(item.remaining), 0)
  const activePayment = items.find((item) => item.id === paymentDebtId) ?? null
  const debtAlerts = data.alerts.filter((alert) => alert.kind === 'debt')

  function resetForm() {
    setEditingId(null)
    setDraft({
      kind: 'debt',
      person: '',
      amount: '',
      transaction_date: today,
      due_date: today,
      note: '',
    })
  }

  function resetPaymentForm() {
    setPaymentDebtId(null)
    setPaymentDraft({
      amount: '',
      occurred_at: toDateTimeLocal(new Date().toISOString()),
      wallet_id: data.wallets[0]?.id ?? '',
      note: '',
    })
  }

  function startEdit(item: DebtProgress) {
    setError(null)
    setSuccess(null)
    setEditingId(item.id)
    setDraft({
      kind: item.kind,
      person: item.person,
      amount: String(item.amount),
      transaction_date: item.transaction_date,
      due_date: item.due_date,
      note: item.note ?? '',
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    const payload = {
      kind: draft.kind,
      person: draft.person.trim(),
      amount: parseRupiah(draft.amount),
      transaction_date: draft.transaction_date,
      due_date: draft.due_date,
      note: draft.note.trim() || null,
    }

    try {
      if (editingId) {
        updateDebt(editingId, payload)
        setSuccess('Data utang/piutang berhasil diperbarui.')
      } else {
        addDebt(payload)
        setSuccess('Data utang/piutang berhasil ditambahkan.')
      }
      resetForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan data utang/piutang.')
    }
  }

  function handleDelete(item: DebtProgress) {
    if (!window.confirm(`Hapus data ${item.kind === 'debt' ? 'utang' : 'piutang'} dengan ${item.person}?`)) return
    setError(null)
    setSuccess(null)
    try {
      deleteDebt(item.id)
      setSuccess('Data berhasil dihapus.')
      if (editingId === item.id) resetForm()
      if (paymentDebtId === item.id) resetPaymentForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus data.')
    }
  }

  function openPayment(item: DebtProgress) {
    setError(null)
    setSuccess(null)
    setPaymentDebtId(item.id)
    setPaymentDraft({
      amount: '',
      occurred_at: toDateTimeLocal(new Date().toISOString()),
      wallet_id: data.wallets[0]?.id ?? '',
      note: '',
    })
  }

  function handleSubmitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    if (!paymentDebtId) return

    try {
      addDebtPayment({
        debt_id: paymentDebtId,
        amount: parseRupiah(paymentDraft.amount),
        occurred_at: dateTimeLocalToIso(paymentDraft.occurred_at),
        wallet_id: paymentDraft.wallet_id,
        note: paymentDraft.note.trim() || null,
      })
      setSuccess('Pembayaran berhasil dicatat.')
      resetPaymentForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mencatat pembayaran.')
    }
  }

  function handleDeletePayment(payment: DebtPayment) {
    if (!window.confirm('Hapus pembayaran ini? Saldo sumber dana akan disesuaikan kembali.')) return
    setError(null)
    setSuccess(null)
    try {
      deleteDebtPayment(payment.id)
      setSuccess('Pembayaran berhasil dihapus.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus pembayaran.')
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Utang &amp; Piutang</h1>
        <p>Pantau kewajiban bayar dan tagihan kepada pihak lain, lengkap dengan riwayat pembayaran.</p>
      </header>

      <div className="grid stats">
        <div className="card">
          <div className="stat-label">Total utang</div>
          <div className="stat-value expense">{formatRupiah(totalDebt)}</div>
          <div className="stat-hint">{debts.length} catatan utang</div>
        </div>
        <div className="card">
          <div className="stat-label">Sisa utang</div>
          <div className="stat-value expense">{formatRupiah(debtRemaining)}</div>
          <div className="stat-hint">Belum dibayar</div>
        </div>
        <div className="card">
          <div className="stat-label">Total piutang</div>
          <div className="stat-value income">{formatRupiah(totalReceivable)}</div>
          <div className="stat-hint">{receivables.length} catatan piutang</div>
        </div>
        <div className="card">
          <div className="stat-label">Sisa piutang</div>
          <div className="stat-value income">{formatRupiah(receivableRemaining)}</div>
          <div className="stat-hint">Belum diterima</div>
        </div>
      </div>

      {debtAlerts.length > 0 && (
        <div className="message error" style={{ marginTop: 18 }}>
          <strong>Jatuh tempo:</strong>{' '}
          {debtAlerts.map((alert) => `${alert.title} — ${alert.body}`).join(' · ')}
        </div>
      )}

      {error && <div className="message error" style={{ marginTop: 18 }}>{error}</div>}
      {success && !error && <div className="message success" style={{ marginTop: 18 }}>{success}</div>}

      {activePayment && (
        <section className="card form-card" style={{ marginTop: 18 }}>
          <div className="section-title">
            <h2>
              {activePayment.kind === 'debt' ? 'Bayar utang' : 'Terima piutang'} — {activePayment.person}
            </h2>
            <span className="stat-hint">Sisa {formatRupiah(activePayment.remaining)}</span>
          </div>
          <form onSubmit={handleSubmitPayment}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="debt-payment-amount">Nominal pembayaran</label>
                <input
                  id="debt-payment-amount"
                  inputMode="numeric"
                  placeholder="Rp 500.000,-"
                  value={paymentDraft.amount}
                  onChange={(event) => setPaymentDraft({ ...paymentDraft, amount: event.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="debt-payment-date">Tanggal &amp; jam</label>
                <input
                  id="debt-payment-date"
                  type="datetime-local"
                  value={paymentDraft.occurred_at}
                  onChange={(event) => setPaymentDraft({ ...paymentDraft, occurred_at: event.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="debt-payment-wallet">Sumber dana</label>
                <select
                  id="debt-payment-wallet"
                  value={paymentDraft.wallet_id}
                  onChange={(event) => setPaymentDraft({ ...paymentDraft, wallet_id: event.target.value })}
                  required
                >
                  {data.wallets.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name} — {formatRupiah(wallet.balance)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field full">
                <label htmlFor="debt-payment-note">Catatan (opsional)</label>
                <textarea
                  id="debt-payment-note"
                  maxLength={500}
                  value={paymentDraft.note}
                  onChange={(event) => setPaymentDraft({ ...paymentDraft, note: event.target.value })}
                />
              </div>
            </div>
            <div className="form-actions">
              <button className="button" type="submit" disabled={!data.wallets.length}>
                Simpan pembayaran
              </button>
              <button className="button secondary" type="button" onClick={resetPaymentForm}>Tutup</button>
            </div>
          </form>
        </section>
      )}

      <section className="card form-card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>{editingId ? 'Ubah data' : 'Tambah utang/piutang'}</h2>
          <span className="stat-hint">Catat pihak, nominal, dan jatuh tempo</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="debt-kind">Jenis</label>
              <select
                id="debt-kind"
                value={draft.kind}
                onChange={(event) => setDraft({ ...draft, kind: event.target.value as DebtKind })}
              >
                <option value="debt">Utang (harus dibayar)</option>
                <option value="receivable">Piutang (akan diterima)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="debt-person">Nama pihak</label>
              <input
                id="debt-person"
                placeholder="Contoh: Andi"
                value={draft.person}
                onChange={(event) => setDraft({ ...draft, person: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="debt-amount">Nominal</label>
              <input
                id="debt-amount"
                inputMode="numeric"
                placeholder="Rp 2.000.000,-"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="debt-date">Tanggal transaksi</label>
              <input
                id="debt-date"
                type="date"
                value={draft.transaction_date}
                onChange={(event) => setDraft({ ...draft, transaction_date: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="debt-due">Jatuh tempo</label>
              <input
                id="debt-due"
                type="date"
                value={draft.due_date}
                onChange={(event) => setDraft({ ...draft, due_date: event.target.value })}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="debt-note">Catatan (opsional)</label>
              <textarea
                id="debt-note"
                maxLength={500}
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              {editingId ? 'Simpan perubahan' : 'Tambah data'}
            </button>
            {editingId && (
              <button className="button secondary" type="button" onClick={resetForm}>Batal</button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Daftar utang &amp; piutang</h2>
          <span className="badge soft">{items.length} data</span>
        </div>

        {items.length === 0 ? (
          <div className="empty-state">Belum ada data utang atau piutang.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Jenis</th>
                  <th>Pihak</th>
                  <th>Nominal</th>
                  <th>Dibayar</th>
                  <th>Sisa</th>
                  <th style={{ minWidth: 140 }}>Progres</th>
                  <th>Jatuh tempo</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const info = statusInfo[item.status]
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className={`badge ${item.kind === 'debt' ? 'expense' : 'income'}`}>
                          {item.kind === 'debt' ? 'Utang' : 'Piutang'}
                        </span>
                      </td>
                      <td>
                        <strong>{item.person}</strong>
                        {item.note && <div className="note">{item.note}</div>}
                      </td>
                      <td>{formatRupiah(item.amount)}</td>
                      <td>{formatRupiah(item.paid)}</td>
                      <td style={{ color: item.remaining > 0 ? '#be123c' : '#15803d' }}>
                        {formatRupiah(item.remaining)}
                      </td>
                      <td>
                        <div className="progress">
                          <div
                            className="progress-bar"
                            style={{
                              width: `${item.percent}%`,
                              background: item.status === 'lunas' ? '#16a34a' : '#2563eb',
                            }}
                          />
                        </div>
                        <div className="stat-hint">{item.percent.toFixed(1)}%</div>
                      </td>
                      <td>{item.due_date}</td>
                      <td>
                        <span className="badge soft" style={{ background: info.background, color: info.color }}>
                          {info.label}
                        </span>
                      </td>
                      <td>
                        <div className="actions">
                          {item.status !== 'lunas' && (
                            <button className="button" type="button" onClick={() => openPayment(item)}>
                              {item.kind === 'debt' ? 'Bayar' : 'Terima'}
                            </button>
                          )}
                          <button className="button secondary" type="button" onClick={() => startEdit(item)}>Edit</button>
                          <button className="button danger" type="button" onClick={() => handleDelete(item)}>Hapus</button>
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
          <h2>Riwayat pembayaran per utang/piutang</h2>
          <span className="stat-hint">Hapus pembayaran untuk membatalkan</span>
        </div>

        {items.every((item) => item.payments.length === 0) ? (
          <div className="empty-state">Belum ada pembayaran yang dicatat.</div>
        ) : (
          <div className="grid two">
            {items
              .filter((item) => item.payments.length > 0)
              .map((item) => (
                <div className="card mini-card" key={item.id} style={{ boxShadow: 'none' }}>
                  <div className="section-title">
                    <h3 style={{ margin: 0 }}>
                      {item.kind === 'debt' ? 'Utang' : 'Piutang'}: {item.person}
                    </h3>
                    <span className="badge soft">{item.payments.length} pembayaran</span>
                  </div>
                  <div className="stack">
                    {item.payments.map((payment) => (
                      <div
                        className="list-row"
                        key={payment.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          padding: '8px 0',
                          borderBottom: '1px solid #e2e8f0',
                        }}
                      >
                        <div>
                          <strong>{formatRupiah(payment.amount)}</strong>
                          <div className="stat-hint">{formatDateTime(payment.occurred_at)}</div>
                          {payment.note && <div className="stat-hint">{payment.note}</div>}
                        </div>
                        <button className="button danger" type="button" onClick={() => handleDeletePayment(payment)}>
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </>
  )
}
