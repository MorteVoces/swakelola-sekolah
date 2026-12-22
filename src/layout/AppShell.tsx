// Kerangka aplikasi ala RumpakaSupervisor: sidebar kiri, header ringkas di HP, dock bawah di dalam proyek.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowLeft, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Breadcrumb } from './Breadcrumb'
import { Dock } from './Dock'
import { proyekDariPath } from './nav-core'
import { PemilihProyek, Sidebar } from './Sidebar'

const KUNCI_SIDEBAR = 'rs-sidebar-kecil'
const KUERI_HP = '(max-width: 767px)'

/** Layar HP (laci sidebar) atau laptop (sidebar tetap). */
function useLayarHp(): boolean {
  const [hp, setHp] = useState(() => window.matchMedia?.(KUERI_HP).matches ?? false)
  useEffect(() => {
    const ubah = () => setHp(window.matchMedia?.(KUERI_HP).matches ?? false)
    const m = window.matchMedia?.(KUERI_HP)
    m?.addEventListener?.('change', ubah)
    window.addEventListener('resize', ubah) // cadangan: sebagian peramban tidak mengirim 'change'
    return () => { m?.removeEventListener?.('change', ubah); window.removeEventListener('resize', ubah) }
  }, [])
  return hp
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const proyekId = proyekDariPath(pathname)
  const hp = useLayarHp()
  const [laci, setLaci] = useState(false)
  const [kecil, setKecil] = useState(() => localStorage.getItem(KUNCI_SIDEBAR) === '1')
  const tombolMenu = useRef<HTMLButtonElement>(null)
  const refLaci = useRef<HTMLElement>(null)
  const laciTerbuka = hp && laci
  useEffect(() => setLaci(false), [pathname])
  // Laci HP: fokus masuk ke laci saat dibuka, Esc menutup dan fokus kembali ke tombol menu
  useEffect(() => {
    if (!laciTerbuka) return
    refLaci.current?.querySelector<HTMLElement>('button, a[href], select')?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setLaci(false); tombolMenu.current?.focus() } }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [laciTerbuka])
  const ubahKecil = (k: boolean) => { setKecil(k); localStorage.setItem(KUNCI_SIDEBAR, k ? '1' : '0') }

  return (
    <div className="min-h-screen">
      <header className="app-topbar no-print" inert={laciTerbuka}>
        <button ref={tombolMenu} type="button" className="btn btn-icon shrink-0" style={{ width: 40, height: 40 }} aria-label="Buka menu navigasi" aria-expanded={laciTerbuka} onClick={() => setLaci(true)}>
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
      <Sidebar ref={refLaci} terbuka={laci} kecil={kecil} tersembunyi={hp && !laci} onTutup={() => setLaci(false)} onKecil={ubahKecil} />
      <div className={`app-main-wrap${kecil ? ' sidebar-kecil' : ''}`} inert={laciTerbuka}>
        <main className={`app-main${proyekId ? ' ada-dock' : ''}`}>{proyekId && <Breadcrumb />}{children}</main>
        {proyekId && !laci && <div className={kecil ? 'sidebar-kecil' : undefined}><Dock proyekId={proyekId} /></div>}
      </div>
    </div>
  )
}
