import { useEffect, useState } from 'react'

const KUERI_HP = '(max-width: 767px)'
/** Di bawah 1024 px sidebar jadi laci, supaya tablet memakai lebar penuh dan tidak terhimpit sidebar 256 px. */
const KUERI_LACI = '(max-width: 1023px)'

function useKueri(q: string): boolean {
  const [cocok, setCocok] = useState(() => window.matchMedia?.(q).matches ?? false)
  useEffect(() => {
    const ubah = () => setCocok(window.matchMedia?.(q).matches ?? false)
    const m = window.matchMedia?.(q)
    m?.addEventListener?.('change', ubah)
    window.addEventListener('resize', ubah) // cadangan: sebagian peramban tidak mengirim 'change'
    return () => { m?.removeEventListener?.('change', ubah); window.removeEventListener('resize', ubah) }
  }, [q])
  return cocok
}

/** Layar HP (formulir bertab) atau lebih lebar. */
export const useLayarHp = (): boolean => useKueri(KUERI_HP)
/** Sidebar tampil sebagai laci (HP dan tablet) atau menempel di kiri (laptop). */
export const useLayarLaci = (): boolean => useKueri(KUERI_LACI)
