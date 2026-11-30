'use client'

import WalletEditor from '@/components/WalletEditor'
import { useFinanceData } from '@/lib/use-finance-data'

export default function WalletsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return (
    <>
      <header className="page-header">
        <h1>Sumber Dana</h1>
        <p>Kelola dompet, rekening/bank, dan tujuan dananya. Semua bisa diedit.</p>
      </header>

      <WalletEditor wallets={data.wallets} />

      <div className="message success" style={{ marginTop: 16 }}>
        Tips: tujuan <strong>Dana darurat</strong>, <strong>Tabungan</strong>, dan{' '}
        <strong>Investasi</strong> dipakai Ringkasan serta Kesehatan Keuangan.
      </div>
    </>
  )
}
