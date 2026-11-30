import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { assertSupabaseEnv, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env'

type CookieToSet = { name: string; value: string; options: CookieOptions }

export async function createClient() {
  assertSupabaseEnv()
  const cookieStore = await cookies()

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Dipanggil dari Server Component: refresh dilakukan middleware.
        }
      },
    },
  })
}
