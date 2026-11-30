import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import AppShell from '@/components/AppShell'
import { SESSION_COOKIE } from '@/lib/session-constants'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies()
  const session = cookieStore.get(SESSION_COOKIE)?.value

  if (!session) redirect('/login')

  let email = 'Pengguna'
  try {
    email = decodeURIComponent(session)
  } catch {
    // Cookie tidak terbaca normal: tetap tampilkan fallback.
  }

  return <AppShell email={email}>{children}</AppShell>
}
