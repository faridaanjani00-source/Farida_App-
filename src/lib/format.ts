const TIMEZONE = 'Asia/Jakarta'

const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
})

/** 9000000 -> "Rp 9.000.000,-" */
export function formatRupiah(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount)) return 'Rp 0,-'
  const sign = amount < 0 ? '-' : ''
  return `${sign}Rp ${numberFormatter.format(Math.abs(amount))},-`
}

/** Menerima "9000000", "9.000.000", "Rp 9.000.000,-" */
export function parseRupiah(input: string): number {
  const digits = input.replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

function jakartaParts(date: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  return Object.fromEntries(
    parts.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]),
  )
}

/** ISO -> "24/11/2026 07:30" */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  const p = jakartaParts(date)
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

/** ISO -> value untuk input datetime-local, "2026-11-24T07:30" */
export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const p = jakartaParts(date)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** "2026-11-24T07:30" (Asia/Jakarta) -> ISO UTC. */
export function dateTimeLocalToIso(value: string): string {
  if (!value) return new Date().toISOString()
  const withSeconds = value.length === 16 ? `${value}:00` : value
  return new Date(`${withSeconds}+07:00`).toISOString()
}

/** Key bulan Asia/Jakarta, "2026-11" */
export function monthKey(date: Date | string): string {
  const p = jakartaParts(new Date(date))
  return `${p.year}-${p.month}`
}

const monthLabels = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
]

/** "2026-11" -> "Nov 2026" */
export function monthLabel(key: string): string {
  const [year, month] = key.split('-')
  return `${monthLabels[Number(month) - 1] ?? month} ${year}`
}

/** "2026-11" -> "Nov" */
export function shortMonthLabel(key: string): string {
  const month = key.split('-')[1]
  return monthLabels[Number(month) - 1] ?? month
}
