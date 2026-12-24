// Tabel analisa harga satuan pekerjaan format A–F (sama dengan lembar analisa Excel tim), hanya baca:
// A tenaga kerja, B material, C peralatan, D jumlah, E overhead dan keuntungan, F harga satuan.
import { angkaRupiah, satuanTampil } from '../../lib/format'
import { HURUF_JENIS, LABEL_JENIS_ANALISA, type RincianAnalisa } from './analisa-core'
import { formatDesTetap, type Des } from './desimal'

const persen = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })

export function KepalaAnalisa({ aksi, tkdn }: { aksi?: boolean; tkdn?: boolean }) {
  return (
    <thead>
      <tr>
        <th scope="col" style={{ width: 48 }}>No</th><th scope="col" className="kiri">Uraian</th><th scope="col" style={{ width: 90 }}>Satuan</th>
        <th scope="col" style={{ width: 110 }}>Koefisien</th><th scope="col" className="kanan" style={{ width: 150 }}>Harga Dasar (Rp)</th>
        <th scope="col" className="kanan" style={{ width: 160 }}>Jumlah Harga (Rp)</th>
        {tkdn && <th scope="col" style={{ width: 110 }}>TKDN (%)</th>}
        {aksi && <th scope="col" style={{ width: 48 }}><span className="sr-only">Hapus</span></th>}
      </tr>
    </thead>
  )
}

const teksTkdn = (x: Des | null) => (x === null ? <span className="belum-diisi">Belum diisi</span> : formatDesTetap(x, 2, 2))

export function TabelAnalisa({ a, judul, satuan, tkdn = false }: { a: RincianAnalisa; judul: string; satuan?: string; tkdn?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabel tabel-rupiah w-full text-sm" style={{ minWidth: 640 }} aria-label={`Analisa ${judul}`}>
        <KepalaAnalisa tkdn={tkdn} />
        <tbody>
          {a.kelompok.flatMap((k) => [
            <tr key={k.jenis} className="baris-judul">
              <td>{HURUF_JENIS[k.jenis]}</td><td className="kiri">{LABEL_JENIS_ANALISA[k.jenis]}</td><td /><td /><td /><td className="kanan">{angkaRupiah(k.subtotal)}</td>{tkdn && <td />}
            </tr>,
            ...k.baris.map((x, i) => (
              <tr key={`${k.jenis}-${x.kode}`}>
                <td>{i + 1}</td><td className="kiri">{x.nama}</td><td>{satuanTampil(x.satuan)}</td>
                <td>{formatDesTetap(x.koefisien, 3, 6)}</td><td className="kanan">{x.harga === null ? <span className="belum-diisi">Belum ada</span> : angkaRupiah(x.harga)}</td><td className="kanan">{angkaRupiah(x.jumlah)}</td>{tkdn && <td>{teksTkdn(x.tkdn)}</td>}
              </tr>
            )),
          ])}
          <tr className="baris-judul"><td>D</td><td className="kiri">Jumlah tenaga, material, dan peralatan</td><td /><td /><td /><td className="kanan">{angkaRupiah(a.jumlahD)}</td>{tkdn && <td />}</tr>
          <tr className="baris-judul"><td>E</td><td className="kiri">Overhead dan keuntungan</td><td>%</td><td>{persen(a.overhead)}</td><td /><td className="kanan">{angkaRupiah(a.nilaiE)}</td>{tkdn && <td />}</tr>
          <tr className="baris-ruang"><td>F</td><td className="kiri">Harga satuan{satuan ? ` per ${satuanTampil(satuan)}` : ''}</td><td /><td /><td /><td className="kanan">{angkaRupiah(a.hargaSatuan)}</td>{tkdn && <td>{teksTkdn(a.tkdn.persen)}</td>}</tr>
        </tbody>
      </table>
    </div>
  )
}
