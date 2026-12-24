// Menyimpan perubahan petugas dari papan tim: layar langsung ikut, disimpan berurutan, dan bisa diurungkan.
import { useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useToast } from '../../layout/Toast'
import { ubahPetugas } from './api'
import { terapkanPetugas, type Petugas } from './petugas-core'

export type SusunTim = (tambah: Petugas[], cabut: Petugas[], pesan: string) => Promise<void>

export function useSusunTim(): SusunTim {
  const qc = useQueryClient()
  const { tampilkan } = useToast()
  const antre = useRef<Promise<void>>(Promise.resolve())
  const menunggu = useRef(0)
  const susun = (tambah: Petugas[], cabut: Petugas[], pesan: string, urungkan = true): Promise<void> => {
    const pasang = (x: Petugas[], y: Petugas[]) => qc.setQueryData<Petugas[]>(['penugasan', 'semua'], (l) => (l ? terapkanPetugas(l, x, y) : l))
    menunggu.current++
    antre.current = antre.current.then(async () => {
      try {
        await ubahPetugas(tambah, cabut)
        tampilkan({ teks: pesan, durasi: 6000, ...(urungkan ? { aksi: { label: 'Urungkan', jalankan: () => void susun(cabut, tambah, 'Perubahan diurungkan', false) } } : {}) })
      } catch (e) {
        pasang(cabut, tambah)
        tampilkan({ teks: `Tidak tersimpan: ${e instanceof Error ? e.message : 'coba lagi'}`, durasi: 8000 })
      }
      // Muat ulang hanya setelah antrean habis, supaya perubahan yang belum tersimpan tidak hilang sebentar dari layar
      if (--menunggu.current === 0) await qc.invalidateQueries({ queryKey: ['penugasan'] })
    })
    void qc.cancelQueries({ queryKey: ['penugasan', 'semua'] })
    pasang(tambah, cabut)
    return antre.current
  }
  return (tambah, cabut, pesan) => susun(tambah, cabut, pesan)
}
