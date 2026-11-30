'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { DEMO_EMAIL, DEMO_PASSWORD, loginLocal, registerLocal } from '@/lib/local-store'

type Mode = 'login' | 'register'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(DEMO_EMAIL)
  const [password, setPassword] = useState(DEMO_PASSWORD)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function switchMode(nextMode: Mode) {
    setMode(nextMode)
    setError(null)
    setMessage(null)
    if (nextMode === 'register') {
      setFullName('')
      setEmail('')
      setPassword('')
    } else {
      setEmail(DEMO_EMAIL)
      setPassword(DEMO_PASSWORD)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setLoading(true)

    const result =
      mode === 'register'
        ? registerLocal(email, password, fullName)
        : loginLocal(email, password)

    setLoading(false)
    if (!result.ok) {
      setError(result.error ?? 'Gagal masuk.')
      return
    }

    if (mode === 'register') {
      // Pendaftaran tidak langsung masuk. Pengguna diminta masuk setelah akun dibuat.
      setMode('login')
      setEmail(email.trim().toLowerCase())
      setPassword('')
      setMessage(
        'Akun berhasil dibuat. Mode lokal tidak dapat mengirim email, tetapi notifikasi akun tersimpan di menu Notifikasi setelah Anda masuk. Silakan masuk dengan kata sandi yang Anda buat.',
      )
      return
    }

    router.replace('/dashboard')
    router.refresh()
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="brand">
          <span className="brand-mark">A</span>
          <div>
            Anvora
            <small>Smart Personal Finance</small>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Buat Akun
          </button>
        </div>

        <h1>{mode === 'login' ? 'Selamat datang di Anvora' : 'Buat akun Anvora'}</h1>
        <p>
          {mode === 'login'
            ? 'Kelola pemasukan, pengeluaran, anggaran, dan target keuangan dalam satu tempat.'
            : 'Setelah akun dibuat, Anda akan diminta masuk. Notifikasi akun tersedia di menu Notifikasi (email belum dapat dikirim dalam mode lokal).'}
        </p>

        <form className="stack" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="fullName">Nama lengkap</label>
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Nama kamu"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Kata sandi</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && <div className="message error">{error}</div>}
          {message && <div className="message success">{message}</div>}

          <button className="button" type="submit" disabled={loading}>
            {loading ? 'Memproses…' : mode === 'login' ? 'Masuk' : 'Buat Akun'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="login-hint">
            Akun demo: <strong>{DEMO_EMAIL}</strong> · kata sandi <strong>{DEMO_PASSWORD}</strong>
            <br />
            Email demo lama <strong>demo@fintrack.id</strong> juga masih diterima.
          </div>
        )}
      </div>
    </main>
  )
}
