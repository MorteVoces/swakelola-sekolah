// Menu ⋮ atau klik kanan satu baris RAB: ganti jenis baris, sisipkan, pindah, hapus. Panah atas/bawah berpindah pilihan.
import { useRef } from 'react'
import { panahMenu, type Aksi } from '../../layout/MenuAksi'
import { Popover, type Titik } from '../../layout/Popover'
import { jenisPilihan, larangan, nomorJadi, type BarisItem, type BarisJudul, type JenisPilihan, type Lembar } from './lembar-core'

/** Jenis baris beserta namanya di layar, dari tingkat teratas. */
export const JENIS: [JenisPilihan, string][] = [['judul', 'Judul'], ['sub', 'Sub judul'], ['item', 'Item']]
export type AksiBaris = { jadikan: JenisPilihan } | 'analisa' | 'sisip' | 'naik' | 'turun' | 'hapus'

export function MenuBaris(p: { jangkar: HTMLElement; titik?: Titik; umum: Aksi[]; lembar: Lembar; baris: BarisJudul | BarisItem; adaAnalisa: boolean; onAksi: (a: AksiBaris) => void; onTutup: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const kini = jenisPilihan(p.baris)
  const lain: [AksiBaris, string][] = [
    ...(p.adaAnalisa ? [['analisa', 'Lihat analisa'] as [AksiBaris, string]] : []),
    ['sisip', 'Sisipkan baris di bawah'], ['naik', 'Pindah ke atas'], ['turun', 'Pindah ke bawah'],
  ]
  return (
    <Popover jangkar={p.jangkar} titik={p.titik} label="Menu baris" peran="menu" lebar={240} onTutup={p.onTutup} onKeyDown={(e) => panahMenu(e, ref.current, p.onTutup)}>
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
        {p.umum.map((a) => <button key={a.label} type="button" role="menuitem" className="popover-pilihan" onClick={() => { p.onTutup(); a.jalankan?.() }}>{a.label}</button>)}
        <button type="button" role="menuitem" className="popover-pilihan btn-danger" onClick={() => p.onAksi('hapus')}>Hapus baris</button>
      </div>
    </Popover>
  )
}
