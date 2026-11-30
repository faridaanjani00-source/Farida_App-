'use client'

import { useMemo, useState } from 'react'
import { formatRupiah, toDateTimeLocal } from '@/lib/format'
import {
  addRecurring,
  deleteRecurring,
  toggleRecurring,
  updateRecurring,
} from '@/lib/local-store'
import type { RecurringRule, RecurrenceFrequency } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

const emptyForm = {
  type: 'expense' as RecurringRule['type'],
  amount: '',
  category_id: '',
  wallet_id: '',
  frequency: 'monthly' as RecurrenceFrequency,
  start_date: new Date().toISOString().slice(0, 10),
  note: '',
}

export default function RecurringPage() {
  const { data, loading } = useFinanceData()
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const categories = useMemo(
    () => (data?.categories ?? []).filter((item) => item.kind === form.type),
    [data?.categories, form.type],
  )

  if (loading || !data) return <div className="card">Memuat data…</div>

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    try {
      const input = {
        type: form.type,
        amount: Number(form.amount),
        category_id: form.category_id,
        wallet_id: form.wallet_id,
        note: form.note || null,
        frequency: form.frequency,
        start_date: form.start_date,
      }
      if (editing) {
        updateRecurring(editing, input)
        setSuccess('Jadwal berulang diperbarui. Transaksi yang sudah dibuat tidak diubah.')
        setEditing(null)
      } else {
        addRecurring(input)
        setSuccess('Jadwal berulang dibuat. Transaksi dibuat otomatis maksimal sekali per periode.')
      }
      setForm({ ...emptyForm, start_date: form.start_date })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.')
    }
  }

  const startEdit = (rule: RecurringRule) => {
    setEditing(rule.id)
    setForm({
      type: rule.type,
      amount: String(rule.amount),
      category_id: rule.category_id,
      wallet_id: rule.wallet_id,
      note: rule.note ?? '',
      frequency: rule.frequency,
      start_date: rule.start_date,
    })
    setError('')
    setSuccess('')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Transaksi Berulang</h1>
          <p>Otomatisasi pemasukan dan pengeluaran yang terjadi berkala.</p>
        </div>
      </div>

      <div className="grid two">
        <section className="card form-card">
          <h2 className="section-title">{editing ? 'Ubah Jadwal' : 'Jadwal Baru'}</h2>
          <form onSubmit={submit}>
            <div className="form-grid">
              <div className="field">
                <label>Jenis</label>
                <select
                  value={form.type}
                  onChange={(event) => {
                    setForm({ ...form, type: event.target.value as RecurringRule['type'], category_id: '' })
                    setEditing(null)
                  }}
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>
              <div className="field">
                <label>Nominal (Rp)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.amount}
                  onChange={(event) => setForm({ ...form, amount: event.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="field">
                <label>Kategori</label>
                <select required value={form.category_id} onChange={(event) => setForm({ ...form, category_id: event.target.value })}>
                  <option value="">Pilih kategori</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Sumber dana</label>
                <select required value={form.wallet_id} onChange={(event) => setForm({ ...form, wallet_id: event.target.value })}>
                  <option value="">Pilih sumber dana</option>
                  {data.wallets.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>{wallet.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Frekuensi</label>
                <select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as RecurrenceFrequency })}>
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
              </div>
              <div className="field">
                <label>Tanggal mulai</label>
                <input type="date" required value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
              </div>
              <div className="field full">
                <label>Catatan</label>
                <input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Contoh: gaji bulanan" />
              </div>
            </div>
            <div className="form-actions">
              <button className="button" type="submit">{editing ? 'Simpan Perubahan' : 'Tambah Jadwal'}</button>
              {editing && <button className="button secondary" type="button" onClick={() => { setEditing(null); setForm(emptyForm) }}>Batal</button>}
            </div>
            {error && <div className="message error">{error}</div>}
            {success && <div className="message success">{success}</div>}
          </form>
        </section>

        <section className="card">
          <h2 className="section-title">Daftar Jadwal</h2>
          <div className="stack">
            {data.recurring.length === 0 && <div className="empty-state">Belum ada transaksi berulang.</div>}
            {data.recurring.map((rule) => {
              const generated = data.transactions.filter((tx) => tx.recurring_id === rule.id)
              const last = generated[0]
              return (
                <div className="mini-card" key={rule.id}>
                  <div className="list-row">
                    <div>
                      <strong>{rule.note || data.categories.find((item) => item.id === rule.category_id)?.name}</strong>
                      <div className="stat-hint">
                        {rule.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {rule.frequency} · mulai {rule.start_date}
                      </div>
                      <div className="stat-hint">
                        {data.wallets.find((wallet) => wallet.id === rule.wallet_id)?.name} · {generated.length} transaksi dibuat
                        {last && ` · terakhir ${last.occurred_at.slice(0, 10)}`}
                      </div>
                    </div>
                    <strong>{formatRupiah(rule.amount)}</strong>
                  </div>
                  <div className="actions">
                    <span className={`chip ${rule.active ? 'success' : ''}`}>{rule.active ? 'Aktif' : 'Dijeda'}</span>
                    <button className="button secondary small" type="button" onClick={() => toggleRecurring(rule.id)}>
                      {rule.active ? 'Jeda' : 'Aktifkan'}
                    </button>
                    <button className="button secondary small" type="button" onClick={() => startEdit(rule)}>Ubah</button>
                    <button className="button danger small" type="button" onClick={() => { if (window.confirm('Hapus jadwal ini? Transaksi yang sudah dibuat tetap tersimpan.')) deleteRecurring(rule.id) }}>Hapus</button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="section-title">Riwayat Transaksi Hasil Jadwal</h2>
        <div className="stack">
          {data.transactions.filter((tx) => tx.recurring_id).slice(0, 30).map((tx) => (
            <div className="list-row" key={tx.id}>
              <div>
                <strong>{tx.note || tx.categories?.name}</strong>
                <div className="stat-hint">{toDateTimeLocal(tx.occurred_at).slice(0, 10)} · {tx.wallets?.name}</div>
              </div>
              <strong className={tx.type === 'income' ? 'income-text' : 'expense-text'}>
                {tx.type === 'income' ? '+' : '-'}{formatRupiah(tx.amount)}
              </strong>
            </div>
          ))}
          {!data.transactions.some((tx) => tx.recurring_id) && <div className="empty-state">Belum ada transaksi otomatis.</div>}
        </div>
      </section>
    </>
  )
}
