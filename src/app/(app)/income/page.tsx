'use client'

import TransactionForm from '@/components/TransactionForm'
import TransactionTable from '@/components/TransactionTable'
import { useFinanceData } from '@/lib/use-finance-data'

export default function IncomePage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  const { categories, wallets, transactions } = data
  const incomes = transactions.filter((tx) => tx.type === 'income')

  return (
    <>
      <header className="page-header">
        <h1>Pemasukan</h1>
        <p>Catat gaji, penghasilan tambahan, dan pemasukan lainnya.</p>
      </header>

      <TransactionForm type="income" categories={categories} wallets={wallets} />

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Riwayat pemasukan</h2>
          <span className="badge soft">{incomes.length} transaksi</span>
        </div>
        <TransactionTable transactions={incomes} />
      </section>
    </>
  )
}
