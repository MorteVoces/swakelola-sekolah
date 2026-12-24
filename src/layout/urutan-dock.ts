// Urutan menu bawah pilihan pengguna, disimpan per perangkat.
import { useState } from 'react'
import type { TabDock } from './nav-core'

const KUNCI = 'rs-dock-urutan'

export function bacaUrutan(): TabDock[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? '[]')
    return Array.isArray(x) ? x.filter((t): t is TabDock => typeof t === 'string') : []
  } catch { return [] }
}

export function useUrutanDock(): [TabDock[], (u: TabDock[]) => void] {
  const [urutan, setUrutan] = useState(bacaUrutan)
  const simpan = (u: TabDock[]) => {
    setUrutan(u)
    try {
      if (u.length) localStorage.setItem(KUNCI, JSON.stringify(u))
      else localStorage.removeItem(KUNCI)
    } catch { /* penyimpanan tidak tersedia: tetap berlaku di sesi ini */ }
  }
  return [urutan, simpan]
}
