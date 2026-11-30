'use client'

import { type FormEvent, useState } from 'react'
import {
  dateTimeLocalToIso,
  formatDateTime,
  formatRupiah,
  parseRupiah,
  toDateTimeLocal,
} from '@/lib/format'
import {
  addGoal,
  addGoalContribution,
  deleteGoal,
  deleteGoalContribution,
  updateGoal,
} from '@/lib/local-store'
import type { GoalContribution, GoalProgress } from '@/lib/types'
import { useFinanceData, type FinanceData } from '@/lib/use-finance-data'

type GoalDraft = {
  name: string
  target: string
  target_date: string
  wallet_id: string
  note: string
}

type ContributionDraft = {
  amount: string
  occurred_at: string
  wallet_id: string
  note: string
  correction: boolean
}

export default function GoalsPage() {
  const { data, loading } = useFinanceData()

  if (loading || !data) {
    return <div className="card">Memuat data…</div>
  }

  return <GoalsContent data={data} />
}

function GoalsContent({ data }: { data: FinanceData }) {
  const today = new Date().toISOString().slice(0, 10)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<GoalDraft>({
    name: '',
    target: '',
    target_date: today,
    wallet_id: '',
    note: '',
  })
  const [contributionGoalId, setContributionGoalId] = useState<string | null>(null)
  const [contributionDraft, setContributionDraft] = useState<ContributionDraft>({
    amount: '',
    occurred_at: toDateTimeLocal(new Date().toISOString()),
    wallet_id: '',
    note: '',
    correction: false,
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const goals = data.goalProgress
  const totalTarget = goals.reduce((acc, goal) => acc + Number(goal.target), 0)
  const totalSaved = goals.reduce((acc, goal) => acc + Number(goal.saved), 0)
  const totalRemaining = goals.reduce((acc, goal) => acc + Number(goal.remaining), 0)
  const activeGoal = goals.find((goal) => goal.id === contributionGoalId) ?? null

  function resetGoalForm() {
    setEditingId(null)
    setDraft({ name: '', target: '', target_date: today, wallet_id: '', note: '' })
  }

  function resetContributionForm() {
    setContributionGoalId(null)
    setContributionDraft({
      amount: '',
      occurred_at: toDateTimeLocal(new Date().toISOString()),
      wallet_id: '',
      note: '',
      correction: false,
    })
  }

  function startEdit(goal: GoalProgress) {
    setError(null)
    setSuccess(null)
    setEditingId(goal.id)
    setDraft({
      name: goal.name,
      target: String(goal.target),
      target_date: goal.target_date,
      wallet_id: goal.wallet_id ?? '',
      note: goal.note ?? '',
    })
  }

  function handleSubmitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    const payload = {
      name: draft.name.trim(),
      target: parseRupiah(draft.target),
      target_date: draft.target_date,
      wallet_id: draft.wallet_id || null,
      note: draft.note.trim() || null,
    }

    try {
      if (editingId) {
        updateGoal(editingId, payload)
        setSuccess('Target tabungan berhasil diperbarui.')
      } else {
        addGoal(payload)
        setSuccess('Target tabungan berhasil ditambahkan.')
      }
      resetGoalForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan target tabungan.')
    }
  }

  function handleDeleteGoal(goal: GoalProgress) {
    if (!window.confirm(`Hapus target “${goal.name}” beserta seluruh setorannya?`)) return
    setError(null)
    setSuccess(null)
    try {
      deleteGoal(goal.id)
      setSuccess('Target tabungan berhasil dihapus.')
      if (editingId === goal.id) resetGoalForm()
      if (contributionGoalId === goal.id) resetContributionForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus target tabungan.')
    }
  }

  function openContribution(goal: GoalProgress) {
    setError(null)
    setSuccess(null)
    setContributionGoalId(goal.id)
    setContributionDraft({
      amount: '',
      occurred_at: toDateTimeLocal(new Date().toISOString()),
      wallet_id: goal.wallet_id ?? data.wallets[0]?.id ?? '',
      note: '',
      correction: false,
    })
  }

  function handleSubmitContribution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    if (!contributionGoalId) return

    try {
      const nominal = parseRupiah(contributionDraft.amount)
      addGoalContribution({
        goal_id: contributionGoalId,
        amount: contributionDraft.correction ? -nominal : nominal,
        occurred_at: dateTimeLocalToIso(contributionDraft.occurred_at),
        wallet_id: contributionDraft.wallet_id || null,
        note: contributionDraft.note.trim() || null,
        allow_correction: contributionDraft.correction,
      })
      setSuccess(contributionDraft.correction ? 'Koreksi dana berhasil disimpan.' : 'Setoran berhasil ditambahkan.')
      resetContributionForm()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menambahkan setoran.')
    }
  }

  function handleDeleteContribution(contribution: GoalContribution) {
    if (!window.confirm('Hapus setoran ini? Saldo sumber dana akan dikembalikan.')) return
    setError(null)
    setSuccess(null)
    try {
      deleteGoalContribution(contribution.id)
      setSuccess('Setoran berhasil dihapus.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghapus setoran.')
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Target Tabungan</h1>
        <p>Rencanakan tujuan finansial dan catat setiap setoran hingga target tercapai.</p>
      </header>

      <div className="grid stats">
        <div className="card">
          <div className="stat-label">Total target</div>
          <div className="stat-value">{formatRupiah(totalTarget)}</div>
          <div className="stat-hint">{goals.length} target tabungan</div>
        </div>
        <div className="card">
          <div className="stat-label">Terkumpul</div>
          <div className="stat-value income">{formatRupiah(totalSaved)}</div>
          <div className="stat-hint">Dari {data.contributions.length} setoran</div>
        </div>
        <div className="card">
          <div className="stat-label">Sisa target</div>
          <div className="stat-value">{formatRupiah(totalRemaining)}</div>
          <div className="stat-hint">
            {totalTarget > 0 ? `${((totalSaved / totalTarget) * 100).toFixed(1)}% terkumpul` : 'Belum ada target'}
          </div>
        </div>
      </div>

      {error && <div className="message error" style={{ marginTop: 18 }}>{error}</div>}
      {success && !error && <div className="message success" style={{ marginTop: 18 }}>{success}</div>}

      {activeGoal && (
        <section className="card form-card" style={{ marginTop: 18 }}>
          <div className="section-title">
            <h2>Tambah dana — {activeGoal.name}</h2>
            <span className="stat-hint">Sisa target {formatRupiah(activeGoal.remaining)}</span>
          </div>
          <form onSubmit={handleSubmitContribution}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="contribution-amount">Nominal setoran</label>
                <input
                  id="contribution-amount"
                  inputMode="numeric"
                  placeholder="Rp 500.000,-"
                  value={contributionDraft.amount}
                  onChange={(event) => setContributionDraft({ ...contributionDraft, amount: event.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="contribution-date">Tanggal & jam setoran</label>
                <input
                  id="contribution-date"
                  type="datetime-local"
                  value={contributionDraft.occurred_at}
                  onChange={(event) => setContributionDraft({ ...contributionDraft, occurred_at: event.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="contribution-wallet">Sumber dana</label>
                <select
                  id="contribution-wallet"
                  value={contributionDraft.wallet_id}
                  onChange={(event) => setContributionDraft({ ...contributionDraft, wallet_id: event.target.value })}
                >
                  <option value="">Tanpa sumber dana</option>
                  {data.wallets.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name} — {formatRupiah(wallet.balance)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field full">
                <label htmlFor="contribution-note">Catatan (opsional)</label>
                <textarea
                  id="contribution-note"
                  maxLength={500}
                  value={contributionDraft.note}
                  onChange={(event) => setContributionDraft({ ...contributionDraft, note: event.target.value })}
                />
              </div>
              <div className="field full">
                <label className="check-row" htmlFor="contribution-correction">
                  <input
                    id="contribution-correction"
                    type="checkbox"
                    checked={contributionDraft.correction}
                    onChange={(event) => setContributionDraft({ ...contributionDraft, correction: event.target.checked })}
                  />
                  Koreksi dana (tarik kembali dari target ke sumber dana)
                </label>
              </div>
            </div>
            <div className="form-actions">
              <button className="button" type="submit">
                {contributionDraft.correction ? 'Simpan koreksi' : 'Simpan setoran'}
              </button>
              <button className="button secondary" type="button" onClick={resetContributionForm}>Tutup</button>
              <span className="stat-hint">
                {contributionDraft.correction
                  ? 'Koreksi menambah saldo sumber dana dan mengurangi total tabungan.'
                  : 'Setoran mengurangi saldo sumber dana, bukan pemasukan.'}
              </span>
            </div>
          </form>
        </section>
      )}

      <section className="card form-card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>{editingId ? 'Ubah target tabungan' : 'Buat target tabungan'}</h2>
          <span className="stat-hint">Nominal, tanggal pencapaian, dan sumber dana opsional</span>
        </div>
        <form onSubmit={handleSubmitGoal}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="goal-name">Nama target</label>
              <input
                id="goal-name"
                placeholder="Contoh: Dana liburan"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="goal-target">Nominal target</label>
              <input
                id="goal-target"
                inputMode="numeric"
                placeholder="Rp 10.000.000,-"
                value={draft.target}
                onChange={(event) => setDraft({ ...draft, target: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="goal-date">Tanggal pencapaian</label>
              <input
                id="goal-date"
                type="date"
                value={draft.target_date}
                onChange={(event) => setDraft({ ...draft, target_date: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="goal-wallet">Sumber dana (opsional)</label>
              <select
                id="goal-wallet"
                value={draft.wallet_id}
                onChange={(event) => setDraft({ ...draft, wallet_id: event.target.value })}
              >
                <option value="">Tanpa sumber dana</option>
                {data.wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field full">
              <label htmlFor="goal-note">Catatan (opsional)</label>
              <textarea
                id="goal-note"
                maxLength={500}
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="button" type="submit">
              {editingId ? 'Simpan perubahan' : 'Buat target'}
            </button>
            {editingId && (
              <button className="button secondary" type="button" onClick={resetGoalForm}>Batal</button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="section-title">
          <h2>Daftar target</h2>
          <span className="badge soft">{goals.length} target</span>
        </div>

        {goals.length === 0 ? (
          <div className="empty-state">Belum ada target tabungan. Buat target pertama Anda melalui form di atas.</div>
        ) : (
          <div className="grid two">
            {goals.map((goal) => {
              const completed = Boolean(goal.completed_at)
              const contributions = data.contributions
                .filter((item) => item.goal_id === goal.id)
                .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
              const wallet = data.wallets.find((item) => item.id === goal.wallet_id)

              return (
                <div className="card mini-card" key={goal.id} style={{ boxShadow: 'none' }}>
                  <div className="section-title">
                    <h3 style={{ margin: 0 }}>{goal.name}</h3>
                    <span
                      className="badge soft"
                      style={{
                        background: completed ? '#dcfce7' : '#f1f5f9',
                        color: completed ? '#15803d' : '#64748b',
                      }}
                    >
                      {completed ? 'Tercapai' : 'Berlangsung'}
                    </span>
                  </div>

                  <div className="stat-hint">
                    {formatRupiah(goal.saved)} dari {formatRupiah(goal.target)}
                  </div>
                  <div className="progress">
                    <div
                      className="progress-bar"
                      style={{ width: `${goal.percent}%`, background: completed ? '#16a34a' : '#2563eb' }}
                    />
                  </div>
                  <div className="stat-hint">
                    {goal.percent.toFixed(1)}% · sisa {formatRupiah(goal.remaining)}
                  </div>
                  <div className="stat-hint">
                    Target: {goal.target_date} · {wallet ? `Sumber dana: ${wallet.name}` : 'Tanpa sumber dana'}
                  </div>
                  {goal.note && <p className="stat-hint">{goal.note}</p>}
                  {!completed && goal.target_date < today && (
                    <div className="message error" style={{ marginTop: 10 }}>
                      Tanggal target sudah terlewati.
                    </div>
                  )}

                  <div className="actions" style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!completed && (
                      <button className="button" type="button" onClick={() => openContribution(goal)}>
                        Tambah dana
                      </button>
                    )}
                    <button className="button secondary" type="button" onClick={() => startEdit(goal)}>Edit</button>
                    <button className="button danger" type="button" onClick={() => handleDeleteGoal(goal)}>Hapus</button>
                  </div>

                  <div className="section-title" style={{ marginTop: 16, marginBottom: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 13 }}>Riwayat setoran</h3>
                    <span className="stat-hint">{contributions.length} setoran</span>
                  </div>
                  {contributions.length === 0 ? (
                    <div className="empty-state">Belum ada setoran.</div>
                  ) : (
                    <div className="stack">
                      {contributions.map((item) => (
                        <div
                          className="list-row"
                          key={item.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            padding: '8px 0',
                            borderBottom: '1px solid #e2e8f0',
                          }}
                        >
                          <div>
                            <strong>{formatRupiah(item.amount)}</strong>
                            <div className="stat-hint">{formatDateTime(item.occurred_at)}</div>
                            {item.note && <div className="stat-hint">{item.note}</div>}
                          </div>
                          <button className="button danger" type="button" onClick={() => handleDeleteContribution(item)}>
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
