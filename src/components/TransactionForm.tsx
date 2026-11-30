'use client'

import { type FormEvent, useState } from 'react'
import { dateTimeLocalToIso, parseRupiah, toDateTimeLocal } from '@/lib/format'
import { addTransaction } from '@/lib/local-store'
import type { Category, TransactionType, Wallet } from '@/lib/types'

interface Props {
  type: TransactionType
  categories: Category[]
  wallets: Wallet[]
}

export default function TransactionForm({ type, categories, wallets }: Props) {
  const options = categories.filter((category) => category.kind === type)

  const [amount, setAmount] = useState('')
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocal(new Date().toISOString()))
  const [categoryId, setCategoryId] = useState(options[0]?.id ?? '')
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const label = type === 'expense' ? 'Pengeluaran' : 'Pemasukan'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(false)

    const numericAmount = parseRupiah(amount)
    if (numericAmount <= 0) {
      setError('Nominal harus lebih dari 0.')
      return
    }

    setLoading(true)

    try {
      addTransaction({
        type,
        amount: numericAmount,
        occurred_at: dateTimeLocalToIso(occurredAt),
        category_id: categoryId,
        wallet_id: walletId,
        note: note.trim() || null,
      })
    } catch (cause) {
      setLoading(false)
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan transaksi.')
      return
    }

    setLoading(false)
    setAmount('')
    setNote('')
    setSuccess(true)
  }

  return (
    <form className="card form-card" onSubmit={handleSubmit}>
      <h2>Tambah {label}</h2>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="amount">Nominal</label>
          <input
            id="amount"
            inputMode="numeric"
            placeholder="Rp 9.000.000,-"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="occurred-at">Tanggal & jam</label>
          <input
            id="occurred-at"
            type="datetime-local"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="category">Kategori</label>
          <select
            id="category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
          >
            {options.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="wallet">Sumber dana</label>
          <select
            id="wallet"
            value={walletId}
            onChange={(event) => setWalletId(event.target.value)}
            required
          >
            {wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name} — {formatWalletType(wallet.type)}
              </option>
            ))}
          </select>
        </div>

        <div className="field full">
          <label htmlFor="note">Catatan (opsional)</label>
          <textarea
            id="note"
            maxLength={500}
            placeholder="Contoh: belanja kebutuhan bulan ini"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </div>

      {error && <div className="message error" style={{ marginTop: 14 }}>{error}</div>}
      {success && <div className="message success" style={{ marginTop: 14 }}>{label} berhasil disimpan.</div>}

      <div className="form-actions">
        <button className="button" type="submit" disabled={loading || !wallets.length}>
          {loading ? 'Menyimpan…' : `Simpan ${label}`}
        </button>
        <span className="stat-hint">Nominal ditampilkan dalam format Rp 9.000.000,-</span>
      </div>
    </form>
  )
}

function formatWalletType(type: string) {
  const map: Record<string, string> = {
    cash: 'Tunai',
    bank: 'Rekening',
    e_wallet: 'E-wallet',
    other: 'Lainnya',
  }
  return map[type] ?? type
}
