import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE } from '@/lib/session-constants'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const session = (await cookies()).get(SESSION_COOKIE)?.value
  redirect(session ? '/dashboard' : '/login')
}
