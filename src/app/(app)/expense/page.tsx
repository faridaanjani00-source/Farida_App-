'use client'

import TransactionForm from '@/components/TransactionForm'
import TransactionTable from '@/components/TransactionTable'
import { useFinanceData } from '@/lib/use-finance-data'

export default function ExpensePage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) return <div className="card">Memuat data…</div>

  const expenses = data.transactions.filter((tx) => tx.type === 'expense')

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Pengeluaran</h1>
          <p>Catat pengeluaran dengan tanggal, jam, kategori, sumber dana, dan catatan.</p>
        </div>
      </header>

      <TransactionForm type="expense" categories={data.categories} wallets={data.wallets} />

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Riwayat pengeluaran</h2>
          <span className="badge soft">{expenses.length} transaksi</span>
        </div>
        <TransactionTable transactions={expenses} />
      </section>
    </>
  )
}
