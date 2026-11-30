'use client'

import { useState } from 'react'
import { deleteTransaction } from '@/lib/local-store'

export default function DeleteTransactionButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false)

  async function handleDelete() {
    if (!window.confirm('Hapus transaksi ini?')) return
    setLoading(true)

    try {
      deleteTransaction(id)
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Gagal menghapus transaksi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button className="button danger" type="button" onClick={handleDelete} disabled={loading}>
      {loading ? '…' : 'Hapus'}
    </button>
  )
}
