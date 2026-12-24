// Jendela kecil yang menempel pada sebuah elemen (menu baris, pilihan analisa). Dirender di body supaya tidak terpotong
// tabel yang bisa digulir. Tutup: klik di luar, Esc, atau halaman digulir.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const JARAK_SEL = 4
const TEPI = 8
/** Posisi kursor di layar. */
export interface Titik { x: number; y: number }

export function Popover({ jangkar, titik, label, peran = 'dialog', lebar = 300, rata = 'kiri', onTutup, onKeyDown, children }: {
  jangkar: HTMLElement
  /** Buka di titik ini (klik kanan), bukan menempel pada jangkar. */
  titik?: Titik
  label: string
  peran?: 'dialog' | 'menu'
  lebar?: number
  /** Sisi jangkar yang disejajarkan. */
  rata?: 'kiri' | 'kanan'
  onTutup: () => void
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: 0, top: 0, maks: 480 })
  const tutup = useRef(onTutup)
  tutup.current = onTutup
  useLayoutEffect(() => {
    const atur = () => {
      const a = titik ? { left: titik.x, right: titik.x, top: titik.y, bottom: titik.y } : jangkar.getBoundingClientRect()
      const JARAK = titik ? 0 : JARAK_SEL
      const tinggi = ref.current?.scrollHeight ?? 0
      const w = Math.min(lebar, window.innerWidth - 2 * TEPI)
      const left = Math.max(TEPI, Math.min(rata === 'kanan' ? a.right - w : a.left, window.innerWidth - w - TEPI))
      const bawah = window.innerHeight - a.bottom - JARAK - TEPI
      const atas = a.top - JARAK - TEPI
      const keAtas = tinggi > bawah && atas > bawah
      const maks = Math.max(160, keAtas ? atas : bawah)
      setPos({ left, maks, top: keAtas ? Math.max(TEPI, a.top - JARAK - Math.min(tinggi, maks)) : a.bottom + JARAK })
    }
    atur()
    const amati = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(atur)
    if (ref.current) amati?.observe(ref.current)
    return () => amati?.disconnect()
  }, [jangkar, titik, lebar, rata])
  useEffect(() => {
    const luar = (e: Event) => { if (!ref.current?.contains(e.target as Node) && (titik || !jangkar.contains(e.target as Node))) tutup.current() }
    // Keyboard HP mengubah tinggi layar: hanya perubahan lebar yang menutup
    const lebarAwal = window.innerWidth
    const ubah = () => { if (window.innerWidth !== lebarAwal) tutup.current() }
    document.addEventListener('pointerdown', luar)
    document.addEventListener('scroll', luar, true)
    window.addEventListener('resize', ubah)
    return () => {
      document.removeEventListener('pointerdown', luar)
      document.removeEventListener('scroll', luar, true)
      window.removeEventListener('resize', ubah)
    }
  }, [jangkar, titik])
  return createPortal(
    <div ref={ref} role={peran} aria-label={label} className="popover" style={{ left: pos.left, top: pos.top, width: lebar, maxHeight: pos.maks }}
      onKeyDown={(e) => { onKeyDown?.(e); if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); onTutup() } }}>
      {children}
    </div>,
    document.body,
  )
}
