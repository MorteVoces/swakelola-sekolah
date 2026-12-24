// Penjaga keluar: selama ada form kotor / penyimpanan tertunda, peramban meminta konfirmasi sebelum muat ulang atau menutup
// tab, dan <PenjagaPindah> menanyakan dulu sebelum pindah halaman di dalam aplikasi.
import { useEffect, useId } from 'react'

const aktif = new Set<string>()
/** Bagian dari `aktif` yang isiannya hilang bila pindah halaman (tidak punya draf di HP dan tidak tersimpan otomatis). */
const hilang = new Set<string>()
function cegah(e: BeforeUnloadEvent) {
  if (aktif.size === 0) return
  e.preventDefault()
  e.returnValue = ''
}
if (typeof window !== 'undefined') window.addEventListener('beforeunload', cegah)

export const pindahMenghilangkanIsian = () => hilang.size > 0
/** Dipanggil tepat sebelum pindah halaman karena isian sudah tersimpan. */
export const izinkanPindah = () => hilang.clear()

/** `pindah: false` untuk form yang drafnya tersimpan di HP atau tersimpan otomatis: pindah halaman tidak menghilangkan isian. */
export function usePenjagaKeluar(kotor: boolean, { pindah = true }: { pindah?: boolean } = {}) {
  const id = useId()
  useEffect(() => {
    if (kotor) aktif.add(id)
    else aktif.delete(id)
    if (kotor && pindah) hilang.add(id)
    else hilang.delete(id)
    return () => { aktif.delete(id); hilang.delete(id) }
  }, [kotor, pindah, id])
}
