'use client'

import { useState } from 'react'
import { addCategory, deleteCategory, updateCategory } from '@/lib/local-store'
import type { Category } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

export default function CategoriesPage() {
  const { data, loading } = useFinanceData()
  const [kind, setKind] = useState<Category['kind']>('expense')
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<Category | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  if (loading || !data) return <div className="card">Memuat data…</div>

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      if (editing) updateCategory(editing.id, { name, kind })
      else addCategory(kind, name)
      setName('')
      setEditing(null)
      setMessage(editing ? 'Kategori diperbarui.' : 'Kategori ditambahkan.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.')
    }
  }

  const startEdit = (category: Category) => {
    setEditing(category)
    setKind(category.kind)
    setName(category.name)
    setError('')
    setMessage('')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Kategori Transaksi</h1>
          <p>Kelola kategori pemasukan dan pengeluaran sesuai kebutuhan Anda.</p>
        </div>
      </div>

      <div className="grid two">
        <section className="card form-card">
          <h2 className="section-title">{editing ? 'Ubah Kategori' : 'Kategori Baru'}</h2>
          <form onSubmit={submit}>
            <div className="form-grid">
              <div className="field">
                <label>Jenis</label>
                <select value={kind} onChange={(event) => setKind(event.target.value as Category['kind'])}>
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>
              <div className="field">
                <label>Nama kategori</label>
                <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: pendidikan" />
              </div>
            </div>
            {error && <div className="message error">{error}</div>}
            {message && <div className="message success">{message}</div>}
            <div className="form-actions">
              <button className="button" type="submit">{editing ? 'Simpan Perubahan' : 'Tambah Kategori'}</button>
              {editing && <button className="button secondary" type="button" onClick={() => { setEditing(null); setName('') }}>Batal</button>}
            </div>
          </form>
        </section>

        <section className="card">
          <h2 className="section-title">Daftar Kategori</h2>
          <div className="stack">
            {(['expense', 'income'] as const).map((group) => (
              <div key={group}>
                <h3 className="section-title">{group === 'expense' ? 'Pengeluaran' : 'Pemasukan'}</h3>
                {data.categories.filter((item) => item.kind === group).map((category) => (
                  <div className="list-row" key={category.id}>
                    <div>
                      <strong>{category.name}</strong>
                      <div className="stat-hint">{category.is_system ? 'Kategori bawaan' : 'Kategori buatan Anda'}</div>
                    </div>
                    <div className="actions">
                      <button className="button secondary small" type="button" onClick={() => startEdit(category)}>Ubah</button>
                      <button className="button danger small" type="button" onClick={() => { if (window.confirm(`Hapus kategori ${category.name}?`)) { try { deleteCategory(category.id); setMessage('Kategori dihapus.') } catch (err) { setError(err instanceof Error ? err.message : 'Gagal menghapus.') } } }}>Hapus</button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
