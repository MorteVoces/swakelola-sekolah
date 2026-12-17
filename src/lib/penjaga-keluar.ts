// Penjaga keluar: selama ada form kotor / penyimpanan tertunda, peramban meminta konfirmasi sebelum muat ulang atau menutup tab.
import { useEffect, useId } from 'react'

const aktif = new Set<string>()
function cegah(e: BeforeUnloadEvent) {
  if (aktif.size === 0) return
  e.preventDefault()
  e.returnValue = ''
}
if (typeof window !== 'undefined') window.addEventListener('beforeunload', cegah)

export function usePenjagaKeluar(kotor: boolean) {
  const id = useId()
  useEffect(() => {
    if (kotor) aktif.add(id)
    else aktif.delete(id)
    return () => { aktif.delete(id) }
  }, [kotor, id])
}
