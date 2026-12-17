// Simpan otomatis: perubahan yang sah disimpan setelah jeda singkat, lalu toast "Urungkan" (2 detik) mengembalikan
// nilai sebelumnya (dan menyimpannya). Perubahan yang belum tersimpan dijaga dari muat ulang/tutup tab dan
// disimpan saat komponen ditinggalkan (pindah halaman).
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
  const tersimpan = useRef(json)
  const terbaru = useRef({ nilai, json, valid, simpan })
  terbaru.current = { nilai, json, valid, simpan }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const antre = useRef<Promise<void>>(Promise.resolve())
  const modeUrung = useRef(false)
  const [status, setStatus] = useState<StatusSimpan>('tersimpan')
  const [pesan, setPesan] = useState<string | null>(null)

  const jalankan = useCallback((v: T, j: string, senyap = false) => {
    antre.current = antre.current.then(async () => {
      if (j === tersimpan.current) return
      setStatus('menyimpan')
      try {
        await terbaru.current.simpan(v)
        const sebelumnya = JSON.parse(tersimpan.current) as T
        tersimpan.current = j
        setPesan(null)
        setStatus(terbaru.current.json === j ? 'tersimpan' : 'menunggu')
        if (senyap) return
        if (modeUrung.current) {
          modeUrung.current = false
          toast.tampilkan({ teks: 'Perubahan dibatalkan' })
        } else {
          toast.tampilkan({ teks: `${label} tersimpan`, aksi: { label: 'Urungkan', jalankan: () => { modeUrung.current = true; pulihkan(sebelumnya) } } })
        }
      } catch (e) {
        modeUrung.current = false
        setPesan(e instanceof Error ? e.message : 'Gagal menyimpan')
        setStatus('galat')
      }
    })
    return antre.current
  }, [label, pulihkan, toast])

  useEffect(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    if (json === tersimpan.current) { setStatus((s) => (s === 'menyimpan' ? s : 'tersimpan')); return }
    if (!valid) { setStatus('tidak-valid'); return }
    setStatus((s) => (s === 'galat' ? s : 'menunggu'))
    timer.current = setTimeout(() => { timer.current = null; void jalankan(terbaru.current.nilai, terbaru.current.json) }, jeda)
  }, [json, valid, jeda, jalankan])

  // Ditinggalkan sebelum jeda habis: simpan sekarang (tanpa toast).
  useEffect(() => () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    const t = terbaru.current
    if (t.valid && t.json !== tersimpan.current) void t.simpan(t.nilai).catch(() => undefined)
  }, [])

  usePenjagaKeluar(status !== 'tersimpan')

  const simpanSekarang = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const t = terbaru.current
    if (!t.valid) return Promise.resolve()
    if (t.json === tersimpan.current && status !== 'galat') return antre.current
    return jalankan(t.nilai, t.json)
  }, [jalankan, status])

  return { status, pesan, simpanSekarang }
}
