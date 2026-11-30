import { type NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE } from '@/lib/session-constants'

/**
 * Proteksi route memakai cookie sesi lokal. Tidak memanggil Supabase lagi:
 * kunci yang tersedia tidak valid dan menyebabkan semua halaman redirect
 * ke /login (atau error 500) sebelum sempat dibuka.
 */
export function middleware(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE)?.value
  const path = request.nextUrl.pathname
  const isLoginPage = path === '/login'

  if (!session && !isLoginPage) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  if (session && isLoginPage) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
