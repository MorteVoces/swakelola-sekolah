// Menahan perpindahan halaman di dalam aplikasi selama ada isian yang akan hilang (lihat lib/penjaga-keluar).
import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'
import { pindahMenghilangkanIsian } from '../lib/penjaga-keluar'
import { tanya } from './Tanya'

export function PenjagaPindah() {
  const blok = useBlocker(({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && pindahMenghilangkanIsian())
  useEffect(() => {
    if (blok.state !== 'blocked') return
    void tanya('Tinggalkan halaman ini? Isian yang belum disimpan akan hilang.', { batal: 'Tetap di sini' }).then((ya) => (ya ? blok.proceed() : blok.reset()))
  }, [blok])
  return null
}
