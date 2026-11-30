'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatRupiah } from '@/lib/format'
import type { CategorySlice } from '@/lib/types'

const COLORS = ['#d96c91', '#b77a98', '#79a98a', '#d9a15c', '#a87f9b', '#8fa99a', '#c48da6']

export default function SpendingPieChart({ data }: { data: CategorySlice[] }) {
  if (!data.length) {
    return <div className="empty-state">Belum ada data pengeluaran.</div>
  }

  return (
    <div>
      <div style={{ width: '100%', height: 280 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={55}
              outerRadius={95}
              paddingAngle={2}
            >
              {data.map((slice, index) => (
                <Cell key={slice.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatRupiah(Number(value))} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {data.map((slice, index) => (
          <div className="legend-row" key={slice.name}>
            <span className="dot" style={{ background: COLORS[index % COLORS.length] }} />
            <span style={{ flex: 1 }}>{slice.name}</span>
            <strong>{slice.percent.toFixed(1)}%</strong>
            <span>{formatRupiah(slice.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
