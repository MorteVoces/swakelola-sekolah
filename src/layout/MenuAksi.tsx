// Menu aksi satu baris (klik kanan atau tombol titik tiga): daftar pilihan, bisa berisi satu tingkat pilihan lanjutan.
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Popover, type Titik } from './Popover'

export interface Aksi {
  label: string
  jalankan?: () => void
  /** Pilihan lanjutan, mis. daftar kategori. */
  anak?: Aksi[]
  /** Tidak bisa dipakai; teksnya menjelaskan alasannya. */
  mati?: string | false | null
  bahaya?: boolean
  /** Garis pemisah di atasnya. */
  pisah?: boolean
}
/** Buang yang tidak berlaku: `ada && { ... }`. */
export const aksiAda = (...xs: (Aksi | false | null | undefined)[]): Aksi[] => xs.filter((x): x is Aksi => !!x)

const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 14 } as const

/** Panah atas/bawah berpindah pilihan, Tab menutup. */
export function panahMenu(e: KeyboardEvent, isi: HTMLElement | null, onTutup: () => void) {
  if (e.key === 'Tab') { onTutup(); return }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const xs = [...(isi?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
  const i = xs.indexOf(document.activeElement as HTMLButtonElement)
  xs[i < 0 ? (e.key === 'ArrowDown' ? 0 : xs.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : -1) + xs.length) % xs.length]?.focus()
}

export function MenuAksi({ jangkar, titik, label, judul, aksi, onTutup }: {
  jangkar: HTMLElement; titik?: Titik; label: string
  /** Baris keterangan di kepala menu, mis. "3 item dipilih". */
  judul?: string
  aksi: Aksi[]; onTutup: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [buka, setBuka] = useState<Aksi | null>(null)
  useLayoutEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus() }, [buka])
  const isi = buka?.anak ?? aksi
  return (
    <Popover jangkar={jangkar} titik={titik} label={label} peran="menu" lebar={240} onTutup={onTutup} onKeyDown={(e) => {
      if (buka && e.key === 'ArrowLeft') { e.preventDefault(); setBuka(null) } else panahMenu(e, ref.current, onTutup)
    }}>
      <div ref={ref}>
        {judul && !buka && <p className="popover-kepala popover-ket" role="presentation">{judul}</p>}
        {buka && <button type="button" role="menuitem" className="popover-pilihan popover-balik" onClick={() => setBuka(null)}><ChevronLeft {...IKON} />{buka.label}</button>}
        {isi.map((a, i) => (
          <button key={a.label} type="button" role="menuitem" aria-haspopup={a.anak ? 'menu' : undefined} disabled={!!a.mati} title={a.mati || undefined}
            className={`popover-pilihan${a.bahaya ? ' btn-danger' : ''}${a.pisah && i > 0 ? ' is-pisah' : ''}`}
            onClick={() => { if (a.anak) setBuka(a); else { onTutup(); a.jalankan?.() } }}>
            <span className="grow">{a.label}{a.mati && <span className="popover-ket block">{a.mati}</span>}</span>{a.anak && <ChevronRight {...IKON} />}
          </button>
        ))}
      </div>
    </Popover>
  )
}
