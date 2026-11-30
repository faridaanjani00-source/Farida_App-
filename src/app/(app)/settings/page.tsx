'use client'

import { useState } from 'react'
import { downloadJson, downloadExcel } from '@/lib/export'
import { exportData, importData, resetLocalData, updateSettings } from '@/lib/local-store'
import { useFinanceData } from '@/lib/use-finance-data'

export default function SettingsPage() {
  const { data, loading } = useFinanceData()
  const [form, setForm] = useState<{ fullName: string; budgetAlerts: boolean; billReminders: boolean; debtReminders: boolean; compactMode: boolean } | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (loading || !data) return <div className="card">Memuat data…</div>

  const values = form ?? {
    fullName: data.settings.fullName,
    budgetAlerts: data.settings.budgetAlerts,
    billReminders: data.settings.billReminders,
    debtReminders: data.settings.debtReminders,
    compactMode: data.settings.compactMode,
  }

  const save = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      updateSettings(values)
      setForm(null)
      setMessage('Pengaturan disimpan.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.')
    }
  }

  const downloadBackup = () => {
    const content = exportData()
    downloadJson(`backup-anvora-${new Date().toISOString().slice(0, 10)}.json`, content)
    setMessage('Backup data berhasil diunduh.')
  }

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setMessage('')
    try {
      importData(await file.text())
      setMessage('Data berhasil dipulihkan dari backup.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan data.')
    }
    event.target.value = ''
  }

  const exportSummary = () => {
    downloadExcel(
      `-ringkasan-anvora-${new Date().toISOString().slice(0, 10)}.xls`,
      'Ringkasan Data Anvora',
      ['Keterangan', 'Nilai'],
      [
        ['Nama pengguna', data.settings.fullName],
        ['Email', data.account.email],
        ['Total saldo', data.summary.totalBalance],
        ['Pemasukan bulan ini', data.summary.incomeThisMonth],
        ['Pengeluaran bulan ini', data.summary.expenseThisMonth],
        ['Jumlah transaksi', data.transactions.length],
        ['Jumlah anggaran', data.budgets.length],
        ['Jumlah target tabungan', data.goals.length],
        ['Jumlah tagihan', data.bills.length],
        ['Jumlah utang/piutang', data.debts.length],
      ],
    )
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Pengaturan</h1>
          <p>Atur preferensi aplikasi, pengingat, dan kelola data Anda.</p>
        </div>
      </div>

      <div className="grid two">
        <section className="card form-card">
          <h2 className="section-title">Preferensi Aplikasi</h2>
          <form onSubmit={save}>
            <div className="form-grid">
              <div className="field full">
                <label>Nama tampilan</label>
                <input value={values.fullName} onChange={(event) => setForm({ ...values, fullName: event.target.value })} />
              </div>
              <label className="check-row"><input type="checkbox" checked={values.budgetAlerts} onChange={(event) => setForm({ ...values, budgetAlerts: event.target.checked })} /> Peringatan anggaran 75% / 90% / 100%</label>
              <label className="check-row"><input type="checkbox" checked={values.billReminders} onChange={(event) => setForm({ ...values, billReminders: event.target.checked })} /> Pengingat tagihan sebelum jatuh tempo</label>
              <label className="check-row"><input type="checkbox" checked={values.debtReminders} onChange={(event) => setForm({ ...values, debtReminders: event.target.checked })} /> Pengingat utang dan piutang jatuh tempo</label>
              <label className="check-row"><input type="checkbox" checked={values.compactMode} onChange={(event) => setForm({ ...values, compactMode: event.target.checked })} /> Tampilan ringkas (berlaku pada sesi berikutnya)</label>
            </div>
            <div className="form-actions"><button className="button" type="submit">Simpan Pengaturan</button></div>
            {message && <div className="message success">{message}</div>}
            {error && <div className="message error">{error}</div>}
          </form>
        </section>

        <section className="card">
          <h2 className="section-title">Backup & Ekspor Data</h2>
          <div className="stack">
            <div className="mini-card">
              <strong>Backup lengkap</strong>
              <div className="stat-hint">Unduh seluruh data Anvora sebagai file JSON.</div>
              <div className="actions"><button className="button secondary" type="button" onClick={downloadBackup}>Unduh Backup</button></div>
            </div>
            <div className="mini-card">
              <strong>Pulihkan data</strong>
              <div className="stat-hint">Timpa data saat ini dengan file backup JSON.</div>
              <input type="file" accept="application/json,.json" onChange={handleImport} />
            </div>
            <div className="mini-card">
              <strong>Ringkasan aplikasi</strong>
              <div className="stat-hint">Ekspor ringkasan data ke format Excel.</div>
              <div className="actions"><button className="button secondary" type="button" onClick={exportSummary}>Ekspor Ringkasan</button></div>
            </div>
            <div className="mini-card">
              <strong>Reset data lokal</strong>
              <div className="stat-hint">Menghapus seluruh data dan kembali ke kondisi awal. Tindakan ini tidak dapat dibatalkan.</div>
              <div className="actions">
                <button className="button danger" type="button" onClick={() => { if (window.confirm('Reset seluruh data Anvora? Semua catatan akan hilang.')) { resetLocalData(); window.location.href = '/login' } }}>Reset Data</button>
              </div>
            </div>
          </div>
          <p className="chart-note">Data disimpan di browser perangkat ini. Ekspor backup secara berkala.</p>
        </section>
      </div>
    </>
  )
}
