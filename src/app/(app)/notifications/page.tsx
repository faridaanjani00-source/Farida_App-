'use client'

import {
  clearNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/local-store'
import { useFinanceData } from '@/lib/use-finance-data'

const kindLabels = {
  budget: 'Anggaran',
  bill: 'Tagihan',
  debt: 'Utang/Piutang',
  goal: 'Target tabungan',
  system: 'Sistem',
} as const

export default function NotificationsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) return <div className="card">Memuat data…</div>

  const alerts = data.alerts.map((alert) => ({ ...alert, read: false, created_at: '' }))

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Notifikasi</h1>
          <p>Pengingat otomatis berdasarkan anggaran, tagihan, utang, dan target Anda.</p>
        </div>
        <div className="actions">
          <button className="button secondary" type="button" onClick={markAllNotificationsRead}>Tandai dibaca</button>
          <button className="button secondary" type="button" onClick={() => { if (window.confirm('Hapus semua notifikasi tersimpan?')) clearNotifications() }}>Bersihkan</button>
        </div>
      </div>

      <div className="grid two">
        <section className="card">
          <h2 className="section-title">Pengingat Aktif <span className="badge soft">{alerts.length}</span></h2>
          <div className="stack">
            {alerts.length === 0 && <div className="empty-state">Tidak ada pengingat saat ini. Semua kondisi dalam batas aman.</div>}
            {alerts.map((alert) => (
              <div className={`mini-card alert ${alert.kind === 'bill' || alert.kind === 'debt' ? 'warn' : alert.kind === 'goal' ? 'success' : 'info'}`} key={alert.id}>
                <span className={`chip ${alert.kind}`}>{kindLabels[alert.kind]}</span>
                <strong className="block">{alert.title}</strong>
                <div>{alert.body}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="section-title">Riwayat Notifikasi</h2>
          <div className="stack">
            {data.notifications.length === 0 && <div className="empty-state">Belum ada notifikasi tersimpan.</div>}
            {data.notifications.map((item) => (
              <div className={`mini-card ${item.read ? '' : 'unread'}`} key={item.id}>
                <div className="list-row">
                  <div>
                    <span className={`chip ${item.kind}`}>{kindLabels[item.kind]}</span>
                    <strong className="block">{item.title}</strong>
                    <div>{item.body}</div>
                  </div>
                  {!item.read && <button className="button secondary small" type="button" onClick={() => markNotificationRead(item.id)}>Tandai dibaca</button>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
