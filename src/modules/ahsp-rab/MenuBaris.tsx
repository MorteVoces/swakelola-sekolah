// Menu ⋮ satu baris RAB: ganti jenis baris, sisipkan, pindah, hapus. Panah atas/bawah berpindah pilihan.
import { useRef, type KeyboardEvent } from 'react'
import { Popover } from '../../layout/Popover'
import { jenisPilihan, larangan, nomorJadi, type BarisItem, type BarisJudul, type JenisPilihan, type Lembar } from './lembar-core'

/** Jenis baris beserta namanya di layar, dari tingkat teratas. */
export const JENIS: [JenisPilihan, string][] = [['judul', 'Judul'], ['sub', 'Sub judul'], ['item', 'Item']]
export type AksiBaris = { jadikan: JenisPilihan } | 'analisa' | 'sisip' | 'naik' | 'turun' | 'hapus'

export function MenuBaris(p: { jangkar: HTMLElement; lembar: Lembar; baris: BarisJudul | BarisItem; adaAnalisa: boolean; onAksi: (a: AksiBaris) => void; onTutup: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const kini = jenisPilihan(p.baris)
  const panah = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') { p.onTutup(); return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const xs = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    const i = xs.indexOf(document.activeElement as HTMLButtonElement)
    xs[(i + (e.key === 'ArrowDown' ? 1 : -1) + xs.length) % xs.length]?.focus()
  }
  const lain: [AksiBaris, string][] = [
    ...(p.adaAnalisa ? [['analisa', 'Lihat analisa'] as [AksiBaris, string]] : []),
    ['sisip', 'Sisipkan baris di bawah'], ['naik', 'Pindah ke atas'], ['turun', 'Pindah ke bawah'],
  ]
  return (
    <Popover jangkar={p.jangkar} label="Menu baris" peran="menu" lebar={240} onTutup={p.onTutup} onKeyDown={panah}>
      <div ref={ref}>
        <p className="popover-kepala popover-ket" role="presentation">Jadikan baris ini</p>
        {JENIS.map(([j, nama]) => {
          const alasan = j === kini ? null : larangan(p.lembar, p.baris.id, j)
          return (
            <button key={j} type="button" role="menuitemradio" aria-checked={j === kini} className={`popover-pilihan${j === kini ? ' is-active' : ''}`} autoFocus={j === kini}
              disabled={!!alasan} title={alasan ?? undefined} onClick={() => (j === kini ? p.onTutup() : p.onAksi({ jadikan: j }))}>
              <span className="grow">{nama}</span>{j === kini ? <span className="popover-ket">sekarang</span>
                : alasan ? <span className="popover-ket">perlu judul di atasnya</span>
                  : <span className="popover-ket">jadi <span className="num">{nomorJadi(p.lembar, p.baris.id, j)}</span></span>}
            </button>
          )
        })}
        <div className="popover-pisah" role="separator" />
        {lain.map(([a, nama]) => <button key={nama} type="button" role="menuitem" className="popover-pilihan" onClick={() => p.onAksi(a)}>{nama}</button>)}
        <button type="button" role="menuitem" className="popover-pilihan btn-danger" onClick={() => p.onAksi('hapus')}>Hapus baris</button>
      </div>
    </Popover>
  )
}
