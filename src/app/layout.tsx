import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'Anvora — Smart Personal Finance',
  description: 'Aplikasi pencatatan keuangan personal modern: transaksi, anggaran, target tabungan, tagihan, utang piutang, analisis, dan laporan.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
