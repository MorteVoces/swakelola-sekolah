// Kerangka aplikasi ala RumpakaSupervisor: sidebar kiri, header ringkas di HP, dock bawah di dalam proyek.
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowLeft, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Dock } from './Dock'
import { proyekDariPath } from './nav-core'
import { PemilihProyek, Sidebar } from './Sidebar'

const KUNCI_SIDEBAR = 'rs-sidebar-kecil'

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const proyekId = proyekDariPath(pathname)
  const [laci, setLaci] = useState(false)
  const [kecil, setKecil] = useState(() => localStorage.getItem(KUNCI_SIDEBAR) === '1')
  useEffect(() => setLaci(false), [pathname])
  const ubahKecil = (k: boolean) => { setKecil(k); localStorage.setItem(KUNCI_SIDEBAR, k ? '1' : '0') }

  return (
    <div className="min-h-screen">
      <header className="app-topbar no-print">
        <button type="button" className="btn btn-icon shrink-0" style={{ width: 40, height: 40 }} aria-label="Buka menu navigasi" onClick={() => setLaci(true)}>
          <Menu size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        {proyekId ? (
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <Link to="/" className="btn shrink-0" style={{ height: 40, padding: '0 10px' }} aria-label="Kembali ke semua proyek"><ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
            <PemilihProyek className="flex-1 min-w-0" label="Ganti proyek (HP)" />
          </div>
        ) : <span className="text-xs font-bold truncate flex-1">Revitalisasi Sekolah</span>}
      </header>
      {laci && <div className="sidebar-backdrop no-print md:hidden" onClick={() => setLaci(false)} aria-hidden="true" />}
      <Sidebar terbuka={laci} kecil={kecil} onTutup={() => setLaci(false)} onKecil={ubahKecil} />
      <div className={`app-main-wrap${kecil ? ' sidebar-kecil' : ''}`}>
        <main className={`app-main${proyekId ? ' ada-dock' : ''}`}>{children}</main>
        {proyekId && !laci && <div className={kecil ? 'sidebar-kecil' : undefined}><Dock proyekId={proyekId} /></div>}
      </div>
    </div>
  )
}
