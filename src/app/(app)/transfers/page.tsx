'use client'

import { type FormEvent, useState } from 'react'
import { dateTimeLocalToIso, formatDateTime, formatRupiah, parseRupiah, toDateTimeLocal } from '@/lib/format'
import { addTransfer, deleteTransfer } from '@/lib/local-store'
import { useFinanceData, type FinanceData } from '@/lib/use-finance-data'

type Draft = {
  from_wallet_id: string
  to_wallet_id: string
  amount: string
  occurred_at: string
  note: string
}

export default function TransfersPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return <TransfersContent data={data} />
}

function TransfersContent({ data }: { data: FinanceData }) {
  const [draft, setDraft] = useState<Draft>({
    from_wallet_id: data.wallets[0]?.id ?? '',
    to_wallet_id: data.wallets[1]?.id ?? '',
    amount: '',
    occurred_at: toDateTimeLocal(new Date().toISOString()),
    note: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const wallets = data.wallets
  const transfers = [...data.transfers].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
  const walletName = (id: string) => data.wallets.find((wallet) => wallet.id === id)?.name ?? 'Sumber dana dihapus'
  const totalTransfer = transfers.reduce((acc, item) => acc + Number(item.amount), 0)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    if (draft.from_wallet_id === draft.to_wallet_id) {
      setError('Sumber dan tujuan transfer harus berbeda.')
      return
    }

    try {
      addTransfer({
        from_wallet_id: draft.from_wallet_id,
        to_wallet_id: draft.to_wallet_id,
        amount: parseRupiah(draft.amount),
        occurred_at: dateTimeLocalToIso(draft.occurred_at),
        note: draft.note.trim() || null,
      })
      setSuccess('Transfer berhasil dicatat.')
      setDraft((current) => ({
        ...current,
        amount: '',
        note: '',
        occurred_at: toDateTimeLocal(new Date().toISOString()),
      }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mencatat transfer.')
    }
  }

  function handleDelete(id: string) {
    if (!window.confirm('Hapus transfer ini? Saldo kedua sumber dana akan dikembalikan.')) return
    setError(null)
    setSuccess(null)
    try {
      deleteTransfer(id)
      setSuccess('Transfer berhasil dihapus.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus transfer.')
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Transfer Antar Sumber Dana</h1>
        <p>Pindahkan dana antar dompet atau rekening tanpa mengubah total kekayaan.</p>
      </header>

      <div className="message success alert" style={{ marginBottom: 18 }}>
        <strong>Catatan:</strong> transfer TIDAK dihitung sebagai pemasukan atau pengeluaran. Hanya saldo sumber dana
        yang dipindahkan, sehingga total saldo tetap sama.
      </div>

      <div className="grid stats">
        {wallets.map((wallet) => (
          <div className="card" key={wallet.id}>
            <div className="stat-label">{wallet.name}</div>
            <div className="stat-value">{formatRupiah(wallet.balance)}</div>
            <div className="stat-hint">{wallet.purpose === 'operational' ? 'Operasional' : wallet.purpose}</div>
          </div>
        ))}
      </div>

      {error && <div className="message error" style={{ marginTop: 18 }}>{error}</div>}
      {success && !error && <div className="message success" style={{ marginTop: 18 }}>{success}</div>}

      <section className="card form-card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Catat transfer baru</h2>
          <span className="stat-hint">Pilih sumber dan tujuan yang berbeda</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="transfer-from">Dari sumber dana</label>
              <select
                id="transfer-from"
                value={draft.from_wallet_id}
                onChange={(event) => setDraft({ ...draft, from_wallet_id: event.target.value })}
                required
              >
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name} — {formatRupiah(wallet.balance)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="transfer-to">Ke sumber dana</label>
              <select
                id="transfer-to"
                value={draft.to_wallet_id}
                onChange={(event) => setDraft({ ...draft, to_wallet_id: event.target.value })}
                required
              >
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name} — {formatRupiah(wallet.balance)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="transfer-amount">Nominal transfer</label>
              <input
                id="transfer-amount"
                inputMode="numeric"
                placeholder="Rp 1.000.000,-"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="transfer-date">Tanggal & jam</label>
              <input
                id="transfer-date"
                type="datetime-local"
                value={draft.occurred_at}
                onChange={(event) => setDraft({ ...draft, occurred_at: event.target.value })}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="transfer-note">Catatan (opsional)</label>
              <textarea
                id="transfer-note"
                maxLength={500}
                placeholder="Contoh: pindah dana ke rekening tabungan"
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="button" type="submit" disabled={wallets.length < 2}>
              Simpan transfer
            </button>
            <span className="stat-hint">Total ditransfer: {formatRupiah(totalTransfer)}</span>
          </div>
        </form>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Riwayat transfer</h2>
          <span className="badge soft">{transfers.length} transfer</span>
        </div>

        {transfers.length === 0 ? (
          <div className="empty-state">Belum ada transfer antar sumber dana.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Dari</th>
                  <th>Ke</th>
                  <th>Nominal</th>
                  <th>Tanggal</th>
                  <th>Catatan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((item) => (
                  <tr key={item.id}>
                    <td>{walletName(item.from_wallet_id)}</td>
                    <td>{walletName(item.to_wallet_id)}</td>
                    <td className="amount expense">{formatRupiah(item.amount)}</td>
                    <td>{formatDateTime(item.occurred_at)}</td>
                    <td className="note">{item.note ?? '-'}</td>
                    <td>
                      <button className="button danger" type="button" onClick={() => handleDelete(item.id)}>
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
