'use client'

import { useState } from 'react'
import { formatRupiah, parseRupiah } from '@/lib/format'
import { updateWallet } from '@/lib/local-store'
import type { Wallet, WalletPurpose, WalletType } from '@/lib/types'

type Draft = {
  name: string
  type: WalletType
  purpose: WalletPurpose
  opening_balance: string
}

const walletTypes: { value: WalletType; label: string }[] = [
  { value: 'cash', label: 'Dompet tunai' },
  { value: 'bank', label: 'Rekening/bank' },
  { value: 'e_wallet', label: 'E-wallet' },
  { value: 'other', label: 'Lainnya' },
]

const walletPurposes: { value: WalletPurpose; label: string }[] = [
  { value: 'operational', label: 'Operasional' },
  { value: 'emergency', label: 'Dana darurat' },
  { value: 'savings', label: 'Tabungan' },
  { value: 'investment', label: 'Investasi' },
]

export default function WalletEditor({ wallets }: { wallets: Wallet[] }) {
  const [draft, setDraft] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      wallets.map((wallet) => [
        wallet.id,
        {
          name: wallet.name,
          type: wallet.type,
          purpose: wallet.purpose,
          opening_balance: formatRupiah(wallet.opening_balance),
        },
      ]),
    ),
  )
  const [savingId, setSavingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  function patch(id: string, value: Partial<Draft>) {
    setDraft((current) => ({ ...current, [id]: { ...current[id], ...value } }))
  }

  async function save(id: string) {
    const values = draft[id]
    if (!values) return

    setMessage(null)
    setSavingId(id)

    try {
      updateWallet(id, {
        name: values.name.trim(),
        type: values.type,
        purpose: values.purpose,
        opening_balance: parseRupiah(values.opening_balance),
      })
      setMessage('Sumber dana berhasil diperbarui. Saldo dihitung ulang dari transaksi.')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Gagal menyimpan sumber dana.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="card">
      <div className="section-title">
        <h2>Daftar sumber dana</h2>
        <span className="stat-hint">Saldo = saldo awal + pemasukan − pengeluaran</span>
      </div>

      {wallets.map((wallet) => {
        const values = draft[wallet.id]
        return (
          <div className="wallet-row" key={wallet.id}>
            <div className="field">
              <label>Nama</label>
              <input value={values.name} onChange={(e) => patch(wallet.id, { name: e.target.value })} />
            </div>
            <div className="field">
              <label>Jenis</label>
              <select
                value={values.type}
                onChange={(e) => patch(wallet.id, { type: e.target.value as WalletType })}
              >
                {walletTypes.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Tujuan</label>
              <select
                value={values.purpose}
                onChange={(e) => patch(wallet.id, { purpose: e.target.value as WalletPurpose })}
              >
                {walletPurposes.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Saldo awal</label>
              <input
                inputMode="numeric"
                value={values.opening_balance}
                onChange={(e) => patch(wallet.id, { opening_balance: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Saldo saat ini</label>
              <div className="stat-value" style={{ marginTop: 0, fontSize: 16 }}>
                {formatRupiah(wallet.balance)}
              </div>
            </div>
            <button
              className="button"
              type="button"
              onClick={() => save(wallet.id)}
              disabled={savingId === wallet.id}
            >
              {savingId === wallet.id ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        )
      })}

      {message && <div className="message success" style={{ marginTop: 14 }}>{message}</div>}
    </section>
  )
}
