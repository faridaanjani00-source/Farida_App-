'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import NavLinks from '@/components/NavLinks'
import { monthLabel, monthKey } from '@/lib/format'
import { logoutLocal } from '@/lib/local-store'
import { useFinanceData } from '@/lib/use-finance-data'

export default function AppShell({ email, children }: { email: string; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { data } = useFinanceData()
  const name = data?.settings.fullName || email.split('@')[0] || 'Pengguna'
  const alertCount = data?.alerts.length ?? 0
  const greeting = (() => {
    const hour = new Date().getHours()
    if (hour < 11) return 'Selamat pagi'
    if (hour < 15) return 'Selamat siang'
    if (hour < 18) return 'Selamat sore'
    return 'Selamat malam'
  })()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  async function handleLogout() {
    logoutLocal()
    await fetch('/auth/sign-out', { method: 'POST' })
    router.replace('/login')
    router.refresh()
  }

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} />}
      <aside className="sidebar">
        <div className="sidebar-top">
          <Link href="/dashboard" className="brand">
            <span className="brand-mark">A</span>
            {!collapsed && <div>Anvora<small>Smart Personal Finance</small></div>}
          </Link>
          <button className="sidebar-toggle" type="button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}>
            {collapsed ? '»' : '«'}
          </button>
        </div>

        <div className="sidebar-scroll">
          <NavLinks collapsed={collapsed} />
        </div>

        <div className="sidebar-footer">
          <Link href="/profile" className="sidebar-user" title={`${name} · ${email}`}>
            <span className="avatar">{name.charAt(0).toUpperCase()}</span>
            {!collapsed && <div><strong>{name}</strong><small>{email}</small></div>}
          </Link>
          <button className="logout-button" type="button" onClick={handleLogout}>
            {collapsed ? '⏻' : 'Keluar'}
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-button" type="button" onClick={() => setMobileOpen((value) => !value)} aria-label="Buka menu">☰</button>
          <div className="topbar-greeting">
            <strong>{greeting}, {name}</strong>
            <span>Periode {monthLabel(monthKey(new Date()))}</span>
          </div>
          <div className="topbar-actions">
            <Link className="icon-button" href="/notifications" aria-label="Notifikasi" title="Notifikasi">
              ◇
              {alertCount > 0 && <span className="notification-dot">{alertCount > 9 ? '9+' : alertCount}</span>}
            </Link>
            <Link className="icon-button" href="/profile" aria-label="Profil" title="Profil">◉</Link>
          </div>
        </header>
        <div className="main-content">{children}</div>
      </main>
    </div>
  )
}
