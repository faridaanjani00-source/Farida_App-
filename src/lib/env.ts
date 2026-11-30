function clean(value: string | undefined) {
  const v = (value ?? '').trim().replace(/^['"]|['"]$/g, '')
  if (!v || v.includes('YOUR_PROJECT') || v.includes('YOUR_ANON_KEY') || v.includes('YOUR_LOCAL_ANON_KEY')) {
    return ''
  }
  return v
}

export const SUPABASE_URL = clean(process.env.NEXT_PUBLIC_SUPABASE_URL)
// Supabase dashboard istilahnya bisa "anon public" / "Publishable API key".
export const SUPABASE_ANON_KEY =
  clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
  clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)

export function assertSupabaseEnv() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Supabase env belum diisi. Salin .env.example ke .env.local lalu isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY dari Supabase Dashboard > Project Settings > API.',
    )
  }
}
