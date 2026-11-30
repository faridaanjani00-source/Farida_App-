'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export interface NavGroup {
  label: string
  links: { href: string; label: string; icon: string }[]
}

export const navGroups: NavGroup[] = [
  {
    label: 'MENU UTAMA',
    links: [
      { href: '/dashboard', label: 'Dashboard', icon: '◫' },
      { href: '/transactions', label: 'Transaksi', icon: '⇄' },
      { href: '/income', label: 'Pemasukan', icon: '↙' },
      { href: '/expense', label: 'Pengeluaran', icon: '↗' },
      { href: '/transfers', label: 'Transfer Dana', icon: '→' },
      { href: '/history', label: 'Riwayat Transaksi', icon: '☷' },
    ],
  },
  {
    label: 'PERENCANAAN KEUANGAN',
    links: [
      { href: '/budgets', label: 'Anggaran Bulanan', icon: '▤' },
      { href: '/goals', label: 'Target Tabungan', icon: '◎' },
      { href: '/bills', label: 'Tagihan & Pengingat', icon: '◷' },
      { href: '/debts', label: 'Utang & Piutang', icon: '⇆' },
      { href: '/calendar', label: 'Kalender Keuangan', icon: '▦' },
    ],
  },
  {
    label: 'ANALISIS KEUANGAN',
    links: [
      { href: '/analytics', label: 'Analisis & Grafik', icon: '◩' },
      { href: '/health', label: 'Kesehatan Keuangan', icon: '♡' },
    ],
  },
  {
    label: 'PENGELOLAAN DATA',
    links: [
      { href: '/reports', label: 'Laporan Keuangan', icon: '▥' },
      { href: '/wallets', label: 'Sumber Dana', icon: '▣' },
      { href: '/categories', label: 'Kategori Transaksi', icon: '◇' },
    ],
  },
  {
    label: 'LAINNYA',
    links: [
      { href: '/settings', label: 'Pengaturan', icon: '⚙' },
      { href: '/profile', label: 'Profil Pengguna', icon: '◉' },
      { href: '/notifications', label: 'Notifikasi', icon: '◇' },
    ],
  },
]

export default function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav className="nav" aria-label="Navigasi utama">
      {navGroups.map((group) => (
        <div className="nav-group" key={group.label}>
          <div className="nav-group-label">{collapsed ? '•' : group.label}</div>
          {group.links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              title={collapsed ? link.label : undefined}
              className={`nav-link ${pathname === link.href ? 'active' : ''}`}
              onClick={onNavigate}
            >
              <span className="nav-icon" aria-hidden="true">{link.icon}</span>
              {!collapsed && <span>{link.label}</span>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}
