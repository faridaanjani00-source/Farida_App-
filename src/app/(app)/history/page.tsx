'use client'

import { useMemo, useState } from 'react'
import { formatRupiah, toDateTimeLocal } from '@/lib/format'
import { deleteTransaction, updateTransaction } from '@/lib/local-store'
import type { Transaction } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

const PAGE_SIZE = 10

export default function HistoryPage() {
  const { data, loading } = useFinanceData()
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [category, setCategory] = useState('')
  const [wallet, setWallet] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<Transaction | null>(null)
  const [edit, setEdit] = useState<Transaction | null>(null)
  const [editAmount, setEditAmount] = useState('')
  const [editNote, setEditNote] = useState('')
  const [message, setMessage] = useState('')

  const rows = useMemo(() => {
    if (!data) return []
    const query = search.trim().toLowerCase()
    return data.transactions.filter((tx) => {
      const note = tx.note ?? ''
      const categoryName = tx.categories?.name ?? ''
      const walletName = tx.wallets?.name ?? ''
      if (query && ![note, categoryName, walletName, String(tx.amount)].some((value) => value.toLowerCase().includes(query))) return false
      if (type && tx.type !== type) return false
      if (category && tx.category_id !== category) return false
      if (wallet && tx.wallet_id !== wallet) return false
      const date = tx.occurred_at.slice(0, 10)
      if (from && date < from) return false
      if (to && date > to) return false
      return true
    }).sort((a, b) => sort === 'newest'
      ? b.occurred_at.localeCompare(a.occurred_at)
      : a.occurred_at.localeCompare(b.occurred_at))
  }, [data, search, type, category, wallet, from, to, sort])

  if (loading || !data) return <div className="card">Memuat data…</div>

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const openEdit = (tx: Transaction) => {
    setDetail(null)
    setEdit(tx)
    setEditAmount(String(tx.amount))
    setEditNote(tx.note ?? '')
    setMessage('')
  }

  const saveEdit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!edit) return
    try {
      updateTransaction(edit.id, { amount: Number(editAmount), note: editNote || null })
      setEdit(null)
      setMessage('Transaksi diperbarui. Saldo dan laporan otomatis menyesuaikan.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal memperbarui transaksi.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Riwayat Transaksi</h1>
          <p>Cari, filter, periksa, dan kelola seluruh transaksi Anda.</p>
        </div>
      </div>

      <section className="card">
        <div className="filters">
          <input className="search-input" type="search" placeholder="Cari catatan, kategori, sumber dana, atau nominal" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          <select value={type} onChange={(event) => { setType(event.target.value); setPage(1) }}>
            <option value="">Semua jenis</option>
            <option value="income">Pemasukan</option>
            <option value="expense">Pengeluaran</option>
          </select>
          <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }}>
            <option value="">Semua kategori</option>
            {data.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select value={wallet} onChange={(event) => { setWallet(event.target.value); setPage(1) }}>
            <option value="">Semua sumber dana</option>
            {data.wallets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1) }} aria-label="Dari tanggal" />
          <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1) }} aria-label="Sampai tanggal" />
          <select value={sort} onChange={(event) => setSort(event.target.value as 'newest' | 'oldest')}>
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
          </select>
        </div>
        {message && <div className="message success">{message}</div>}
        <div className="stat-hint">{rows.length} transaksi ditemukan</div>
      </section>

      <section className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Kategori</th>
                <th>Sumber dana</th>
                <th>Jenis</th>
                <th className="right">Nominal</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((tx) => (
                <tr key={tx.id}>
                  <td>{toDateTimeLocal(tx.occurred_at).slice(0, 10)}</td>
                  <td>{tx.note || '-'}{tx.source === 'recurring' && <span className="chip">Berulang</span>}{tx.source === 'bill' && <span className="chip">Tagihan</span>}</td>
                  <td>{tx.categories?.name ?? '-'}</td>
                  <td>{tx.wallets?.name ?? '-'}</td>
                  <td><span className={`chip ${tx.type}`}>{tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                  <td className={`right ${tx.type === 'income' ? 'income-text' : 'expense-text'}`}>{tx.type === 'income' ? '+' : '-'}{formatRupiah(tx.amount)}</td>
                  <td>
                    <div className="actions">
                      <button className="button secondary small" type="button" onClick={() => setDetail(tx)}>Detail</button>
                      <button className="button secondary small" type="button" onClick={() => openEdit(tx)}>Edit</button>
                      <button className="button danger small" type="button" onClick={() => { if (window.confirm('Hapus transaksi ini?')) { deleteTransaction(tx.id); setMessage('Transaksi dihapus.') } }}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <div className="empty-state">Tidak ada transaksi yang cocok dengan filter.</div>}
        </div>
        <div className="pagination">
          <button className="button secondary small" type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</button>
          <span>Halaman {currentPage} dari {totalPages}</span>
          <button className="button secondary small" type="button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Berikutnya</button>
        </div>
      </section>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2 className="section-title">Detail Transaksi</h2>
            <dl className="detail-list">
              <div><dt>Tanggal</dt><dd>{toDateTimeLocal(detail.occurred_at)}</dd></div>
              <div><dt>Jenis</dt><dd>{detail.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</dd></div>
              <div><dt>Nominal</dt><dd>{formatRupiah(detail.amount)}</dd></div>
              <div><dt>Kategori</dt><dd>{detail.categories?.name ?? '-'}</dd></div>
              <div><dt>Sumber dana</dt><dd>{detail.wallets?.name ?? '-'}</dd></div>
              <div><dt>Catatan</dt><dd>{detail.note || '-'}</dd></div>
              <div><dt>Sumber</dt><dd>{detail.source ?? 'manual'}</dd></div>
            </dl>
            <div className="form-actions">
              <button className="button" type="button" onClick={() => openEdit(detail)}>Edit Transaksi</button>
              <button className="button secondary" type="button" onClick={() => setDetail(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {edit && (
        <div className="modal-backdrop" onClick={() => setEdit(null)}>
          <form className="modal" onSubmit={saveEdit} onClick={(event) => event.stopPropagation()}>
            <h2 className="section-title">Edit Transaksi</h2>
            <div className="form-grid">
              <div className="field">
                <label>Nominal (Rp)</label>
                <input type="number" min="1" required value={editAmount} onChange={(event) => setEditAmount(event.target.value)} />
              </div>
              <div className="field full">
                <label>Catatan</label>
                <input value={editNote} onChange={(event) => setEditNote(event.target.value)} />
              </div>
            </div>
            {message && <div className="message error">{message}</div>}
            <div className="form-actions">
              <button className="button" type="submit">Simpan</button>
              <button className="button secondary" type="button" onClick={() => setEdit(null)}>Batal</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
