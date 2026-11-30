'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatRupiah } from '@/lib/format'
import type { MonthlyPoint } from '@/lib/types'

export default function CashflowChart({ data }: { data: MonthlyPoint[] }) {
  if (!data.length) {
    return <div className="empty-state">Belum ada data arus kas.</div>
  }

  return (
    <div style={{ width: '100%', height: 300 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(value: number) => `${Math.round(value / 1_000_000)}jt`}
          />
          <Tooltip formatter={(value) => formatRupiah(Number(value))} />
          <Legend />
          <Bar dataKey="income" name="Pemasukan" fill="var(--success)" radius={[5, 5, 0, 0]} />
          <Bar dataKey="expense" name="Pengeluaran" fill="var(--danger)" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
      <p className="chart-note">12 bulan terakhir · timezone Asia/Jakarta</p>
    </div>
  )
}
