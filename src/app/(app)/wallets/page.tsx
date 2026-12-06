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
      </header>

      <WalletEditor wallets={data.wallets} />
    </>
  )
}
