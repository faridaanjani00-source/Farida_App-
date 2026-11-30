'use client'

import { useMemo, useState } from 'react'
import { formatRupiah } from '@/lib/format'
import type { CalendarEvent } from '@/lib/types'
import { useFinanceData } from '@/lib/use-finance-data'

const monthNames = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const kindLabels: Record<CalendarEvent['kind'], string> = {
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  bill: 'Tagihan',
  debt: 'Utang',
  receivable: 'Piutang',
  goal: 'Target tabungan',
}

export default function CalendarPage() {
  const { data, loading } = useFinanceData()
  const today = new Date()
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [selected, setSelected] = useState<string | null>(today.toISOString().slice(0, 10))

  const events = useMemo(() => data?.calendarEvents ?? [], [data?.calendarEvents])

  if (loading || !data) return <div className="card">Memuat data…</div>

  const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-`
  const monthEvents = events.filter((event) => event.date.startsWith(prefix))
  const byDate = new Map<string, CalendarEvent[]>()
  monthEvents.forEach((event) => {
    byDate.set(event.date, [...(byDate.get(event.date) ?? []), event])
  })

  const firstDay = new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay()
  const offset = (firstDay + 6) % 7
  const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate()
  const cells: (number | null)[] = [...Array(offset).fill(null)]
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day)
  while (cells.length % 7 !== 0) cells.push(null)

  const shiftMonth = (delta: number) => {
    const date = new Date(Date.UTC(cursor.year, cursor.month + delta, 1))
    setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() })
    setSelected(null)
  }

  const selectedEvents = selected ? (byDate.get(selected) ?? []) : []
  const todayKey = today.toISOString().slice(0, 10)

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Kalender Keuangan</h1>
          <p>Lihat semua jadwal keuangan dalam satu tampilan bulanan.</p>
        </div>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="calendar-header">
            <button className="button secondary small" type="button" onClick={() => shiftMonth(-1)}>Sebelumnya</button>
            <h2 className="section-title">{monthNames[cursor.month]} {cursor.year}</h2>
            <button className="button secondary small" type="button" onClick={() => shiftMonth(1)}>Berikutnya</button>
          </div>
          <div className="calendar-grid">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
              <div className="calendar-weekday" key={day}>{day}</div>
            ))}
            {cells.map((day, index) => {
              if (!day) return <div className="calendar-cell empty" key={`empty-${index}`} />
              const date = `${prefix}${String(day).padStart(2, '0')}`
              const dayEvents = byDate.get(date) ?? []
              return (
                <button
                  type="button"
                  key={date}
                  className={`calendar-cell ${date === todayKey ? 'today' : ''} ${selected === date ? 'selected' : ''}`}
                  onClick={() => setSelected(date)}
                >
                  <span className="calendar-day">{day}</span>
                  <span className="calendar-dots">
                    {[...new Set(dayEvents.map((event) => event.kind))].slice(0, 4).map((kind) => (
                      <i key={kind} className={`dot ${kind}`} title={kindLabels[kind]} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="calendar-legend">
            {(Object.keys(kindLabels) as CalendarEvent['kind'][]).map((kind) => (
              <span className="chip" key={kind}><i className={`dot ${kind}`} /> {kindLabels[kind]}</span>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="section-title">
            {selected ? new Date(`${selected}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Pilih tanggal'}
          </h2>
          {selectedEvents.length === 0 && <div className="empty-state">Tidak ada jadwal pada tanggal ini.</div>}
          <div className="stack">
            {selectedEvents.map((event) => (
              <div className="mini-card" key={`${event.kind}-${event.id}`}>
                <div className="list-row">
                  <div>
                    <span className={`chip ${event.kind}`}>{kindLabels[event.kind]}</span>
                    <strong className="block">{event.title}</strong>
                    <div className="stat-hint">{event.detail}</div>
                  </div>
                  <strong>{formatRupiah(event.amount)}</strong>
                </div>
                {event.status && <div className="stat-hint">Status: {event.status}</div>}
              </div>
            ))}
          </div>
          <div className="divider" />
          <h3 className="section-title">Agenda bulan ini</h3>
          <div className="stack">
            {monthEvents.length === 0 && <div className="empty-state">Belum ada agenda bulan ini.</div>}
            {monthEvents.slice(0, 20).map((event) => (
              <button className="list-row button-link" type="button" key={`${event.kind}-${event.id}`} onClick={() => setSelected(event.date)}>
                <div>
                  <span className={`chip ${event.kind}`}>{kindLabels[event.kind]}</span>
                  <div>{event.title} · {event.date}</div>
                </div>
                <strong>{formatRupiah(event.amount)}</strong>
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
