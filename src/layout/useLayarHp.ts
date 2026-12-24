import { useEffect, useState } from 'react'

const KUERI_HP = '(max-width: 767px)'

/** Layar HP (laci sidebar, formulir bertab) atau laptop. */
export function useLayarHp(): boolean {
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
