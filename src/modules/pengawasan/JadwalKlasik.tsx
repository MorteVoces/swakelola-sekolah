// Kurva S templat klasik: tabel jadwal pelaksanaan (bobot per minggu sebagai batang) dengan garis kurva S di atas kolom minggu.
// Grid CSS: kurva kumulatif menumpang di area kolom minggu yang sama.
import type { CSSProperties, ReactElement } from 'react'
import { angkaRupiah } from '../../lib/format'
import { kolomBulan, susunJadwalKlasik } from './jadwal-klasik'
import type { JadwalBentuk } from './jadwal-core'

export interface BarisJadwal { id: string; uraian: string; jumlah: number; bobot: number; kelompok?: string }

const pct = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })
/** Kolom satu minggu terlalu sempit untuk nama bulan lengkap: "Februari 2027" jadi "Feb 2027". */
const singkat = (bulan: string) => bulan.replace(/^(\S{3})\S*/, '$1')

export function JadwalKlasik({ baris, jadwal, nMinggu, tanggalMulai, realisasi }: {
  baris: BarisJadwal[]
  jadwal: ({ rab_item_id: string } & JadwalBentuk)[]
  nMinggu: number
  tanggalMulai: string | null
  /** kumulatif realisasi (%) per minggu yang sudah lewat; kosong = tanpa garis realisasi */
  realisasi?: number[]
}) {
  const j = susunJadwalKlasik({ item: baris, jadwal, nMinggu })
  const bulan = tanggalMulai ? kolomBulan(tanggalMulai, nMinggu) : []
  const kolomTetap = 4
  const grid: CSSProperties = { display: 'grid', gridTemplateColumns: `6mm minmax(40mm, 1fr) 22mm 12mm repeat(${nMinggu}, minmax(5mm, 9mm))`, fontSize: '7.5pt' }
  const sel = (extra: CSSProperties = {}): CSSProperties => ({ border: '0.5px solid var(--ink-line)', padding: '1px 2px', ...extra })
  const kelompokBaru = (i: number) => baris[i].kelompok && (i === 0 || baris[i - 1].kelompok !== baris[i].kelompok)
  // baris tubuh dimulai setelah kepala (1 baris bulan bila ada + 1 baris minggu)
  const kepala = bulan.length ? 2 : 1
  const barisKelompok = baris.filter((_, i) => kelompokBaru(i)).length
  const akhirTubuh = kepala + baris.length + barisKelompok
  const titik = (xs: number[]) => xs.map((v, i) => `${i + 1},${100 - Math.max(0, Math.min(100, v))}`).join(' ')
  // Garis kurva sebagai gambar latar: tidak meninggikan baris, dan tetap menyambung bila tabel berlanjut ke halaman berikutnya.
  // Gambar latar tidak bisa membaca var(), jadi nilai token warna diambil dulu.
  const kurva = (xs: number[], token: string, putus = ''): CSSProperties => {
    const warna = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
    const gambar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${nMinggu} 100" preserveAspectRatio="none"><polyline points="0,100 ${titik(xs)}" fill="none" stroke="${warna}" stroke-width="1.2" stroke-dasharray="${putus}" vector-effect="non-scaling-stroke"/></svg>`
    return {
      gridColumn: `${kolomTetap + 1} / -1`, gridRow: `${kepala + 1} / ${akhirTubuh + 1}`, zIndex: 1, pointerEvents: 'none',
      background: `url("data:image/svg+xml,${encodeURIComponent(gambar)}") 0 0 / 100% 100% no-repeat`,
      printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact',
    }
  }
  let r = kepala
  return (
    <div className="jadwal-klasik" style={{ ...grid, position: 'relative' }}>
      <div role="table" aria-label="Jadwal pelaksanaan" style={{ display: 'contents' }}>
      {bulan.length > 0 && <div role="row" style={{ display: 'contents' }}>
        <div role="cell" style={sel({ gridColumn: `1 / ${kolomTetap + 1}`, gridRow: 1 })} />
        {bulan.reduce<{ el: ReactElement[]; kol: number }>((a, b) => {
          a.el.push(<div key={b.label} role="columnheader" style={sel({ gridColumn: `${a.kol} / span ${b.span}`, gridRow: 1, textAlign: 'center', fontWeight: 700 })}>{b.span > 1 ? b.label : singkat(b.label)}</div>)
          a.kol += b.span
          return a
        }, { el: [], kol: kolomTetap + 1 }).el}
      </div>}
      <div role="row" style={{ display: 'contents' }}>
      {['No', 'Uraian pekerjaan', 'Jumlah (Rp)', 'Bobot (%)'].map((t, i) => (
        <div key={t} role="columnheader" style={sel({ gridColumn: i + 1, gridRow: kepala, fontWeight: 700, textAlign: 'center' })}>{t}</div>
      ))}
      {Array.from({ length: nMinggu }, (_, m) => (
        <div key={m} role="columnheader" style={sel({ gridColumn: kolomTetap + 1 + m, gridRow: kepala, fontWeight: 700, textAlign: 'center' })}>M{m + 1}</div>
      ))}
      </div>
      {baris.flatMap((b, i) => {
        const el: ReactElement[] = []
        if (kelompokBaru(i)) {
          r++
          el.push(<div key={`k-${i}`} role="row" style={{ display: 'contents' }}><div role="cell" style={sel({ gridColumn: '1 / -1', gridRow: r, fontWeight: 700, fontStyle: 'italic' })}>{b.kelompok}</div></div>)
        }
        r++
        const per = j.perItem.get(b.id) ?? []
        el.push(
          <div key={b.id} role="row" style={{ display: 'contents' }}>
            <div role="cell" style={sel({ gridColumn: 1, gridRow: r, textAlign: 'center' })}>{i + 1}</div>
            <div role="cell" style={sel({ gridColumn: 2, gridRow: r })}>{b.uraian}</div>
            <div role="cell" className="num" style={sel({ gridColumn: 3, gridRow: r })}>{angkaRupiah(b.jumlah)}</div>
            <div role="cell" className="num" style={sel({ gridColumn: 4, gridRow: r })}>{pct(b.bobot)}</div>
            {per.map((v, m) => (
              <div key={m} role="cell" className="num" style={sel({ gridColumn: kolomTetap + 1 + m, gridRow: r, background: v ? 'var(--jadwal-batang)' : undefined, fontSize: '6pt' })}>{v ? pct(v) : ''}</div>
            ))}
          </div>,
        )
        return el
      })}
      {([['Rencana mingguan (%)', j.mingguan], ['Rencana kumulatif (%)', j.kumulatif], ...(realisasi?.length ? [['Realisasi kumulatif (%)', realisasi] as const] : [])] as const).map(([label, xs], k) => (
        <div key={label} role="row" style={{ display: 'contents' }}>
          <div role="rowheader" style={sel({ gridColumn: `1 / ${kolomTetap + 1}`, gridRow: akhirTubuh + 1 + k, fontWeight: 700 })}>{label}</div>
          {Array.from({ length: nMinggu }, (_, m) => (
            <div key={m} role="cell" className="num" style={sel({ gridColumn: kolomTetap + 1 + m, gridRow: akhirTubuh + 1 + k, fontSize: '6pt' })}>{xs[m] === undefined ? '' : pct(xs[m])}</div>
          ))}
        </div>
      ))}
      </div>
      <div data-kurva="rencana" aria-hidden="true" style={kurva(j.kumulatif, '--kurva-rencana')} />
      {realisasi?.length ? <div data-kurva="realisasi" aria-hidden="true" style={kurva(realisasi, '--kurva-realisasi', '3 2')} /> : null}
    </div>
  )
}
