// Tombol "Tema" di sidebar: jendela kecil berisi pilihan palet, tiap pilihan memperlihatkan warnanya sendiri.
import { useRef, useState, type KeyboardEvent } from 'react'
import { Check, Palette } from 'lucide-react'
import { Popover } from './Popover'
import { bacaPalet, PALET, pasangPalet, type Palet } from './tema'

const ikon = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const
const CONTOH = ['--bg-canvas', '--baris-ruang', '--accent-primary', '--kepala-tabel']

export function PilihTema() {
  const [palet, setPalet] = useState<Palet>(bacaPalet)
  const [buka, setBuka] = useState(false)
  const tombol = useRef<HTMLButtonElement>(null)
  const nama = PALET.find((p) => p.kunci === palet)!.nama
  const tutup = () => { setBuka(false); tombol.current?.focus() }

  function panah(e: KeyboardEvent<HTMLDivElement>) {
    const arah = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!arah) return
    e.preventDefault()
    const semua = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
    const kini = semua.indexOf(document.activeElement as HTMLButtonElement)
    semua[(kini + arah + semua.length) % semua.length].focus()
  }

  return (
    <>
      <button ref={tombol} type="button" className="sidebar-item" title={`Tema: ${nama}`} aria-haspopup="menu" aria-expanded={buka} onClick={() => setBuka(!buka)}>
        <Palette {...ikon} /><span className="sidebar-label">Tema: {nama}</span>
      </button>
      {buka && tombol.current && (
        <Popover jangkar={tombol.current} label="Pilih tema" peran="menu" lebar={236} onTutup={tutup} onKeyDown={panah}>
          {PALET.map((p) => (
            <button key={p.kunci} type="button" role="menuitemradio" aria-checked={p.kunci === palet} autoFocus={p.kunci === palet}
              className={`popover-pilihan${p.kunci === palet ? ' is-active' : ''}`} onClick={() => { pasangPalet(p.kunci); setPalet(p.kunci); tutup() }}>
              <span className="contoh-tema" data-palet={p.kunci} aria-hidden="true">
                {CONTOH.map((w) => <span key={w} style={{ background: `var(${w})` }} />)}
              </span>
              <span className="flex-1">{p.nama}</span>
              {p.kunci === palet && <Check {...ikon} />}
            </button>
          ))}
        </Popover>
      )}
    </>
  )
}
