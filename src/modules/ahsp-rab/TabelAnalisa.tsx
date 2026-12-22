// Tabel analisa harga satuan pekerjaan format A–F (sama dengan lembar analisa Excel tim):
// A tenaga kerja, B material, C peralatan, D jumlah, E overhead + profit, F harga satuan pekerjaan.
import { formatRupiah } from '../../lib/format'
import { HURUF_JENIS, LABEL_JENIS_ANALISA, type RincianAnalisa } from './analisa-core'
import { formatDes } from './desimal'

const rp = (n: bigint | null) => (n === null ? '—' : formatRupiah(Number(n)).replace(/^Rp\s?/, ''))
const persen = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`

export function TabelAnalisa({ a, judul }: { a: RincianAnalisa; judul: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" aria-label={`Analisa ${judul}`}>
        <thead>
          <tr style={{ background: 'var(--bg-table-head)' }}>
            <th className="p-1 text-left" style={{ width: '6%' }}>No</th><th className="p-1 text-left">Uraian</th><th className="p-1 text-left">Kode</th>
            <th className="p-1">Sat</th><th className="p-1 text-right">Koefisien</th><th className="p-1 text-right">Harga satuan</th><th className="p-1 text-right">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {a.kelompok.flatMap((k) => [
            <tr key={k.jenis}><td className="p-1 font-semibold">{HURUF_JENIS[k.jenis]}</td><td colSpan={6} className="p-1 font-semibold">{LABEL_JENIS_ANALISA[k.jenis]}</td></tr>,
            ...k.baris.map((x, i) => (
              <tr key={`${k.jenis}-${x.kode}`}>
                <td className="p-1">{i + 1}</td><td className="p-1">{x.nama}</td><td className="p-1">{x.kode}</td><td className="p-1 text-center">{x.satuan}</td>
                <td className="p-1 num">{formatDes(x.koefisien, 4)}</td><td className="p-1 num">{rp(x.harga)}</td><td className="p-1 num">{rp(x.jumlah)}</td>
              </tr>
            )),
            <tr key={`${k.jenis}-jml`}><td /><td colSpan={5} className="p-1 text-right">Jumlah {LABEL_JENIS_ANALISA[k.jenis].toLowerCase()}</td><td className="p-1 num">{rp(k.subtotal)}</td></tr>,
          ])}
          <tr style={{ background: 'var(--bg-table-group)' }}><td className="p-1 font-semibold">D</td><td colSpan={5} className="p-1 font-semibold">Jumlah harga tenaga, material dan peralatan (A + B + C)</td><td className="p-1 num font-semibold">{rp(a.jumlahD)}</td></tr>
          <tr><td className="p-1 font-semibold">E</td><td colSpan={5} className="p-1">Overhead + profit ({persen(a.overhead)})</td><td className="p-1 num">{rp(a.nilaiE)}</td></tr>
          <tr style={{ background: 'var(--bg-table-group)' }}><td className="p-1 font-semibold">F</td><td colSpan={5} className="p-1 font-semibold">Harga satuan pekerjaan</td><td className="p-1 num font-semibold">{rp(a.hargaSatuan)}</td></tr>
        </tbody>
      </table>
    </div>
  )
}
