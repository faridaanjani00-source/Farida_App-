import DeleteTransactionButton from '@/components/DeleteTransactionButton'
import { formatDateTime, formatRupiah } from '@/lib/format'
import type { Transaction } from '@/lib/types'

interface Props {
  transactions: Transaction[]
  showDelete?: boolean
  limit?: number
}

export default function TransactionTable({
  transactions,
  showDelete = true,
  limit,
}: Props) {
  const rows = limit ? transactions.slice(0, limit) : transactions

  if (!rows.length) {
    return <div className="empty-state">Belum ada transaksi pada rentang ini.</div>
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Jenis</th>
            <th>Kategori</th>
            <th>Sumber dana</th>
            <th>Nominal</th>
            <th>Catatan</th>
            {showDelete && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((tx) => (
            <tr key={tx.id}>
              <td>{formatDateTime(tx.occurred_at)}</td>
              <td>
                <span className={`badge ${tx.type}`}>
                  {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                </span>
              </td>
              <td>{tx.categories?.name ?? '—'}</td>
              <td>{tx.wallets?.name ?? '—'}</td>
              <td className={`amount ${tx.type}`}>
                {tx.type === 'income' ? '+' : '-'}
                {formatRupiah(tx.amount)}
              </td>
              <td className="note">
                {tx.note?.replace(/^\[seed\]\s*/, '') || '—'}
              </td>
              {showDelete && (
                <td>
                  <DeleteTransactionButton id={tx.id} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
