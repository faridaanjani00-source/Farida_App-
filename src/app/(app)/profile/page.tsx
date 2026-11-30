'use client'

import { useState } from 'react'
import { updateAccount } from '@/lib/local-store'
import { useFinanceData } from '@/lib/use-finance-data'

export default function ProfilePage() {
  const { data, loading } = useFinanceData()
  const [form, setForm] = useState({ fullName: '', email: '', currentPassword: '', newPassword: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (loading || !data) return <div className="card">Memuat data…</div>

  const values = {
    fullName: form.fullName || data.account.fullName,
    email: form.email || data.account.email,
    currentPassword: form.currentPassword,
    newPassword: form.newPassword,
  }

  const save = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      updateAccount(values)
      setForm({ fullName: '', email: '', currentPassword: '', newPassword: '' })
      setMessage('Profil berhasil diperbarui.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.')
    }
  }

  const initial = data.account.fullName.trim().charAt(0).toUpperCase() || 'A'

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Profil Pengguna</h1>
          <p>Kelola identitas dan keamanan akun Anvora Anda.</p>
        </div>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="profile-hero">
            <div className="avatar large">{initial}</div>
            <div>
              <h2>{data.account.fullName}</h2>
              <p>{data.account.email}</p>
              <span className="badge soft">Akun lokal aktif</span>
            </div>
          </div>
          <div className="divider" />
          <dl className="detail-list">
            <div><dt>Nama tampilan</dt><dd>{data.settings.fullName}</dd></div>
            <div><dt>Mata uang</dt><dd>{data.settings.currency}</dd></div>
            <div><dt>Zona waktu</dt><dd>{data.settings.timezone}</dd></div>
            <div><dt>Jumlah transaksi tercatat</dt><dd>{data.transactions.length}</dd></div>
          </dl>
        </section>

        <section className="card form-card">
          <h2 className="section-title">Ubah Profil & Kata Sandi</h2>
          <form onSubmit={save}>
            <div className="form-grid">
              <div className="field">
                <label>Nama lengkap</label>
                <input value={values.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
              </div>
              <div className="field">
                <label>Email</label>
                <input type="email" value={values.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              </div>
              <div className="field">
                <label>Kata sandi saat ini</label>
                <input type="password" value={values.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} placeholder="Diperlukan untuk ganti sandi" />
              </div>
              <div className="field">
                <label>Kata sandi baru</label>
                <input type="password" value={values.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} placeholder="Minimal 6 karakter" />
              </div>
            </div>
            <div className="form-actions"><button className="button" type="submit">Simpan Perubahan</button></div>
            {message && <div className="message success">{message}</div>}
            {error && <div className="message error">{error}</div>}
          </form>
        </section>
      </div>
    </>
  )
}
