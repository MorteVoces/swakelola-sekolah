// Pilihan minggu laporan ala RumpakaSupervisor: beberapa minggu bisa masuk satu bundel PDF.
import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Popover } from '../../layout/Popover'
import { formatTanggal } from '../../lib/format'
import { rentangMinggu } from './progres-core'

/** "3", "2–4", "1, 3–5" */
export function ringkasMinggu(minggu: number[]): string {
  const xs = [...minggu].sort((a, b) => a - b)
  const bagian: string[] = []
  for (let i = 0; i < xs.length; i++) {
    const awal = xs[i]
    while (xs[i + 1] === xs[i] + 1) i++
    bagian.push(awal === xs[i] ? `${awal}` : `${awal}–${xs[i]}`)
  }
  return bagian.join(', ')
}

export function PilihMinggu({ mulai, jumlah, sekarang, pilih, onUbah }: {
  mulai: string
  jumlah: number
  sekarang: number
  pilih: number[]
  onUbah: (m: number[]) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const [buka, setBuka] = useState(false)
  const semua = Array.from({ length: jumlah }, (_, i) => i + 1)
  const ubah = (m: number, ya: boolean) => onUbah((ya ? [...pilih, m] : pilih.filter((x) => x !== m)).sort((a, b) => a - b))
  return (
    <div className="max-w-xs">
      <span className="label" id="lp-minggu-label">Minggu</span>
      <button ref={ref} type="button" id="lp-minggu" className="input flex items-center gap-2 text-left" aria-labelledby="lp-minggu-label lp-minggu" aria-haspopup="dialog" aria-expanded={buka} onClick={() => setBuka(!buka)}>
        <span className="grow">{pilih.length ? `Minggu ke-${ringkasMinggu(pilih)}` : 'Pilih minggu'}</span>
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {buka && ref.current && (
        <Popover jangkar={ref.current} label="Pilih minggu" lebar={320} onTutup={() => { setBuka(false); ref.current?.focus() }}>
          <div className="flex flex-wrap gap-2 p-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onUbah([sekarang])}>Minggu ini</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onUbah(semua.filter((m) => m <= sekarang))}>Sampai minggu ini</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onUbah([])}>Kosongkan</button>
          </div>
          {semua.map((m) => {
            const r = rentangMinggu(mulai, m)
            return (
              <label key={m} className="popover-pilihan">
                <input type="checkbox" aria-label={`Minggu ke-${m}`} checked={pilih.includes(m)} onChange={(e) => ubah(m, e.target.checked)} />
                <span className="grow">Minggu ke-{m}<span className="popover-ket block">{formatTanggal(r.mulai)} s.d. {formatTanggal(r.selesai)}</span></span>
              </label>
            )
          })}
        </Popover>
      )}
    </div>
  )
}
