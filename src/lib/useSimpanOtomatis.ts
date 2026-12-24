// Simpan otomatis: perubahan yang sah disimpan setelah jeda singkat, lalu toast "Urungkan" (2 detik) mengembalikan
// nilai sebelumnya (dan menyimpannya). Perubahan yang belum tersimpan dijaga dari muat ulang/tutup tab dan
// disimpan saat komponen ditinggalkan (pindah halaman), berurutan setelah penyimpanan yang sedang berjalan.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '../layout/Toast'
import { usePenjagaKeluar } from './penjaga-keluar'

export type StatusSimpan = 'tersimpan' | 'menunggu' | 'menyimpan' | 'tidak-valid' | 'galat'

export function useSimpanOtomatis<T>({ nilai, valid, simpan, pulihkan, label, jeda = 800 }: {
  nilai: T
  valid: boolean
  simpan: (v: T) => Promise<void>
  /** Mengembalikan isian ke nilai sebelumnya (dipakai tombol Urungkan). */
  pulihkan: (v: T) => void
  /** Nama yang tersimpan, mis. "Analisis Ruang Kelas 1" → "Analisis Ruang Kelas 1 tersimpan". */
  label: string
  jeda?: number
}) {
  const toast = useToast()
  const json = JSON.stringify(nilai)
  const [status, setStatus] = useState<StatusSimpan>('tersimpan')
  const [pesan, setPesan] = useState<string | null>(null)
  // Semua yang dipakai penyimpanan dibaca lewat ref: fungsi di bawah dibuat sekali dan selalu memakai nilai terbaru.
  const terbaru = useRef({ nilai, json, valid, simpan, pulihkan, label, toast })
  terbaru.current = { nilai, json, valid, simpan, pulihkan, label, toast }
  const tersimpan = useRef(json)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const antre = useRef<Promise<unknown>>(Promise.resolve())
  const urungKe = useRef<string | null>(null)
  const terpasang = useRef(true)

  const fn = useRef<{ kirim: (v: T, j: string, senyap?: boolean) => Promise<boolean>; urungkan: (j: string) => void } | null>(null)
  if (!fn.current) {
    const setelahSimpan = () => {
      if (!terpasang.current) return
      const t = terbaru.current
      if (t.json === tersimpan.current) return setStatus('tersimpan')
      if (!t.valid) return setStatus('tidak-valid')
      // Isian berubah selagi menyimpan (mis. dikembalikan ke nilai lama) dan tidak ada jeda tertunda: simpan lagi.
      if (!timer.current) void kirim(t.nilai, t.json)
      else setStatus('menunggu')
    }
    const urungkan = (j: string) => {
      urungKe.current = j
      const v = JSON.parse(j) as T
      if (terpasang.current) terbaru.current.pulihkan(v)
      else void kirim(v, j)
    }
    /** Simpan berurutan; hasilnya true bila nilai ini tersimpan (atau memang sudah tersimpan). */
    const kirim = (v: T, j: string, senyap = false): Promise<boolean> => {
      const hasil = antre.current.then(async () => {
        if (j === tersimpan.current) { setelahSimpan(); return true }
        if (terpasang.current) setStatus('menyimpan')
        try {
          await terbaru.current.simpan(v)
        } catch (e) {
          const m = e instanceof Error ? e.message : 'Gagal menyimpan'
          if (urungKe.current === j) urungKe.current = null
          if (terpasang.current) { setPesan(m); setStatus('galat') }
          else terbaru.current.toast.tampilkan({ teks: `${terbaru.current.label} belum tersimpan: ${m}`, durasi: 6000 })
          return false
        }
        const sebelumnya = tersimpan.current
        tersimpan.current = j
        if (terpasang.current) setPesan(null)
        if (urungKe.current === j) {
          urungKe.current = null
          terbaru.current.toast.tampilkan({ teks: 'Perubahan dibatalkan' })
        } else if (!senyap) {
          terbaru.current.toast.tampilkan({ teks: `${terbaru.current.label} tersimpan`, aksi: { label: 'Urungkan', jalankan: () => urungkan(sebelumnya) } })
        }
        setelahSimpan()
        return true
      })
      antre.current = hasil
      return hasil
    }
    fn.current = { kirim, urungkan }
  }

  useEffect(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    if (json === tersimpan.current) { setStatus((s) => (s === 'menyimpan' ? s : 'tersimpan')); return }
    if (!valid) { setStatus('tidak-valid'); return }
    setStatus((s) => (s === 'galat' || s === 'menyimpan' ? s : 'menunggu'))
    timer.current = setTimeout(() => {
      timer.current = null
      const t = terbaru.current
      void fn.current!.kirim(t.nilai, t.json)
    }, jeda)
  }, [json, valid, jeda])

  // Ditinggalkan: simpan perubahan terakhir (juga setelah galat), berurutan setelah penyimpanan yang berjalan.
  useEffect(() => {
    terpasang.current = true
    return () => {
      terpasang.current = false
      if (timer.current) { clearTimeout(timer.current); timer.current = null }
      const t = terbaru.current
      if (t.valid && t.json !== tersimpan.current) void fn.current!.kirim(t.nilai, t.json, true)
    }
  }, [])

  usePenjagaKeluar(status !== 'tersimpan', { pindah: false })

  /** Kirim sekarang tanpa menunggu jeda; true bila isian terakhir tersimpan. */
  const simpanSekarang = useCallback((): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const t = terbaru.current
    if (!t.valid) return Promise.resolve(false)
    return fn.current!.kirim(t.nilai, t.json)
  }, [])

  return { status, pesan, simpanSekarang }
}
