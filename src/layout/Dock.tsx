// Dock bawah hitam matte ala RumpakaSupervisor, hanya di dalam proyek: RAB, Harian, tombol +, Kontrak, Keuangan, Dashboard, Cetak.
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronUp, ClipboardPen, Layers, LayoutDashboard, ListChecks, Plus, Printer, Wallet } from 'lucide-react'
import { useSesi } from '../auth/useSesi'
import { useJabatan } from '../modules/tim/useJabatan'
import { aksiCepat, menuDock, tabAktif, type TabDock } from './nav-core'

const IKON: Record<TabDock, typeof Plus> = { rab: ListChecks, harian: ClipboardPen, kontrak: Layers, keuangan: Wallet, dashboard: LayoutDashboard, cetak: Printer }
const KUNCI_KECIL = 'rs-dock-kecil'

export function Dock({ proyekId }: { proyekId: string }) {
  const { pathname, search } = useLocation()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const [buka, setBuka] = useState<TabDock | null>(null)
  const [kecil, setKecil] = useState(() => localStorage.getItem(KUNCI_KECIL) === '1')
  const ref = useRef<HTMLElement>(null)
  const aktif = tabAktif(pathname)
  const menu = menuDock(proyekId)
  const cepat = aksiCepat({ teamLeader: !!pengguna?.team_leader, jabatan }, proyekId)

  useEffect(() => setBuka(null), [pathname, search])
  useEffect(() => {
    if (!buka) return
    const luar = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setBuka(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBuka(null) }
    document.addEventListener('pointerdown', luar)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', luar); document.removeEventListener('keydown', esc) }
  }, [buka])

  const setUkuran = (k: boolean) => { setKecil(k); localStorage.setItem(KUNCI_KECIL, k ? '1' : '0') }
  if (kecil) {
    return (
      <button type="button" className="dock-pill no-print" onClick={() => setUkuran(false)} aria-label="Tampilkan menu proyek">
        <ChevronUp aria-hidden="true" strokeWidth={1.75} /> Menu
      </button>
    )
  }

  const tab = (t: (typeof menu)[number], i: number) => {
    const Ikon = IKON[t.tab]
    const kelas = `dock-tab${aktif === t.tab ? ' is-active' : ''}`
    const isi = <><Ikon aria-hidden="true" /><span>{t.label}</span></>
    const tombol = t.sub
      ? <button type="button" className={kelas} aria-expanded={buka === t.tab} aria-haspopup="menu" onClick={() => setBuka(buka === t.tab ? null : t.tab)}>{isi}</button>
      : <NavLink to={t.ke} end className={kelas} aria-current={aktif === t.tab ? 'page' : undefined}>{isi}</NavLink>
    return [
      i === 2 && (
        <Link key="cepat" to={cepat.ke} className="dock-fab" aria-label={cepat.label} title={cepat.label}><Plus aria-hidden="true" /></Link>
      ),
      <span key={t.tab} className="contents">{tombol}</span>,
    ]
  }

  const sub = menu.find((m) => m.tab === buka)?.sub
  return (
    <nav ref={ref} className="dock no-print" aria-label="Menu proyek">
      {sub && (
        <div className="dock-sub" role="menu" aria-label={menu.find((m) => m.tab === buka)?.label}>
          {sub.map((s) => (
            <NavLink key={s.ke} to={s.ke} end role="menuitem" className={({ isActive }) => `dock-sub-item${isActive ? ' is-active' : ''}`}>
              <span>{s.label}</span>{s.ket && <span className="ket">{s.ket}</span>}
            </NavLink>
          ))}
        </div>
      )}
      <div className="dock-baris">
        {menu.flatMap(tab)}
        <span className="dock-pisah" aria-hidden="true" />
        <button type="button" className="dock-kecil" aria-label="Perkecil menu proyek" title="Perkecil menu" onClick={() => setUkuran(true)}><ChevronDown aria-hidden="true" /></button>
      </div>
    </nav>
  )
}
