// Dialog modal sederhana: fokus masuk, Escape menutup, Tab berputar di dalam, fokus kembali saat ditutup.
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function Dialog({ judul, onTutup, lebar = 'max-w-3xl', tanya = false, children }: {
  judul: string; onTutup: () => void; lebar?: string
  /** Kotak konfirmasi: tanpa tombol Tutup (isinya sudah punya Batal), tampil di atas dialog lain. */
  tanya?: boolean
  children: ReactNode
}) {
  const kotak = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sebelum = document.activeElement as HTMLElement | null
    kotak.current?.querySelector<HTMLElement>('button, [href], input, select')?.focus()
    return () => sebelum?.focus?.()
  }, [])
  const tombol = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); onTutup(); return }
    if (e.key !== 'Tab' || !kotak.current) return
    const bisa = [...kotak.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select')]
    if (!bisa.length) return
    const [pertama, terakhir] = [bisa[0], bisa[bisa.length - 1]]
    if (e.shiftKey && document.activeElement === pertama) { e.preventDefault(); terakhir.focus() }
    else if (!e.shiftKey && document.activeElement === terakhir) { e.preventDefault(); pertama.focus() }
  }
  // Dirender di body: .card memakai backdrop-filter, yang mengurung elemen fixed di dalam kartu pemanggilnya.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto p-4" style={{ background: 'var(--overlay)' }} onClick={(e) => { if (e.target === e.currentTarget) onTutup() }}>
      <div ref={kotak} role={tanya ? 'alertdialog' : 'dialog'} aria-modal="true" aria-label={judul} className={`card w-full ${lebar} space-y-3`} onKeyDown={tombol}>
        <div className="flex items-center gap-2">
          <h2 className="font-semibold mr-auto">{judul}</h2>
          {!tanya && <button type="button" className="btn btn-sm" onClick={onTutup}>Tutup</button>}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
