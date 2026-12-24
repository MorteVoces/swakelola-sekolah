// Foto yang masih di antrean HP (belum terkirim), dipakai galeri dan formulir harian.
import { useEffect, useState } from 'react'
import { ambilBerkas, daftarAntrean, EVENT_BERUBAH, type ItemAntrean } from './antrean-foto'

export function useAntreanProyek(proyekId: string): ItemAntrean[] {
  const [xs, setXs] = useState<ItemAntrean[]>([])
  useEffect(() => {
    let hidup = true
    const muat = () => void daftarAntrean(proyekId).then((r) => hidup && setXs(r)).catch(() => undefined)
    muat()
    window.addEventListener(EVENT_BERUBAH, muat)
    return () => {
      hidup = false
      window.removeEventListener(EVENT_BERUBAH, muat)
    }
  }, [proyekId])
  return xs
}

export function GambarLokal({ id, alt }: { id: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let u: string | null = null
    let hidup = true
    void ambilBerkas(id).then((b) => {
      if (!hidup || !b) return
      u = URL.createObjectURL(b.thumb)
      setSrc(u)
    })
    return () => {
      hidup = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [id])
  return src ? <img src={src} alt={alt} className="aspect-square w-full rounded object-cover" /> : null
}
