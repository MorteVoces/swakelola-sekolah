// Dokumen rantai PBJ per paket, mengikuti contoh klien (DOKUMEN PBJ): perencanaan, hasil pembandingan,
// negosiasi, surat pemesanan, surat hasil pemeriksaan, berita acara serah terima. Bukti bayar = cetak bukti transaksi.
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { angkaRupiah, formatRupiah, formatTanggal } from '../../lib/format'
import { kalimatTanggal, terbilang } from '../../lib/terbilang'
import { usePbj } from '../pbj/api-pbj'
import { hargaAkhir, totalNego, totalPenawaran, type Pbj } from '../pbj/pbj-core'
import { useProyek } from '../proyek/api'
import { BlokTandaTangan } from './BlokTandaTangan'
import { HalamanA4 } from './HalamanA4'
import { KopSekolah, KopSurat } from './KopSekolah'
import { namaFileDokumen } from './nama-file'

const rp = (n: number | null) => (n === null ? '—' : formatRupiah(n))
const jml = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 4 })
const ganti = (t: string | null | undefined) => t || '……………………'

interface D { proyek: Proyek; pejabat: PejabatProyek[]; p: Pbj }
type Dok = 'perencanaan' | 'pembandingan' | 'negosiasi' | 'pemesanan' | 'pemeriksaan' | 'bast'
const JUDUL: Record<Dok, string> = {
  perencanaan: 'Dokumen Perencanaan', pembandingan: 'Dokumen Hasil Pembandingan', negosiasi: 'Dokumen Negosiasi',
  pemesanan: 'Surat Pemesanan', pemeriksaan: 'Surat Hasil Pemeriksaan', bast: 'Berita Acara Serah Terima',
}
const URUTAN: Dok[] = ['perencanaan', 'pembandingan', 'negosiasi', 'pemesanan', 'pemeriksaan', 'bast']

const alamat = (pr: Proyek) => [pr.alamat, pr.desa, pr.kecamatan, pr.kabupaten].filter(Boolean).join(', ')
const kota = (pr: Proyek) => pr.desa ?? pr.kabupaten ?? undefined
const terpilih = (p: Pbj) => p.penyedia.find((s) => s.id === p.penyedia_terpilih)

function Identitas({ d, baris = [] }: { d: D; baris?: [string, ReactNode][] }) {
  return (
    <table className="dok-identitas"><tbody>
      <tr><td>Nama Satuan Pendidikan</td><td>:</td><td>{d.proyek.nama_sekolah}</td></tr>
      <tr><td>Alamat Satuan Pendidikan</td><td>:</td><td>{alamat(d.proyek)}</td></tr>
      {baris.map(([a, b]) => <tr key={a}><td>{a}</td><td>:</td><td>{b}</td></tr>)}
    </tbody></table>
  )
}

function Perencanaan({ d }: { d: D }) {
  const { p } = d
  return (
    <div>
      <KopSekolah proyek={d.proyek} />
      <p className="dok-judul">DOKUMEN PERENCANAAN</p>
      <Identitas d={d} baris={[['Kategori Barang/Jasa', p.kategori]]} />
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Jenis</th><th>Keterangan</th></tr></thead>
        <tbody>
          <tr><td className="dok-tengah">1</td><td>Jumlah barang/jasa</td><td>{p.item.map((i) => <div key={i.id}>{i.nama}: {jml(i.jumlah)} {i.satuan}</div>)}</td></tr>
          <tr><td className="dok-tengah">2</td><td>Spesifikasi/ruang lingkup barang/jasa</td><td>{ganti(p.spesifikasi)}</td></tr>
          <tr><td className="dok-tengah">3</td><td>Waktu serah terima</td><td>{p.waktu_serah ? formatTanggal(p.waktu_serah) : ganti('')}</td></tr>
          <tr><td className="dok-tengah">4</td><td>Lokasi serah terima</td><td>{ganti(p.lokasi_serah)}</td></tr>
          <tr><td className="dok-tengah">5</td><td>Alokasi anggaran</td><td>{rp(p.alokasi)}<br /><em>{terbilang(p.alokasi)}</em></td></tr>
          <tr><td className="dok-tengah">6</td><td>Persyaratan penyedia</td><td style={{ whiteSpace: 'pre-wrap' }}>{p.persyaratan}</td></tr>
        </tbody>
      </table>
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(d.proyek)} tanggal={p.tanggal_perencanaan} kolom={[{ judul: 'Pelaksana', peran: 'pelaksana' }]} />
      </div>
    </div>
  )
}

function Pembandingan({ d }: { d: D }) {
  const { p } = d
  const pilih = terpilih(p)
  return (
    <div>
      <KopSekolah proyek={d.proyek} />
      <p className="dok-judul">DOKUMEN HASIL PEMBANDINGAN</p>
      <Identitas d={d} baris={[['Kategori Barang/Jasa', p.kategori], ['Hasil Pembandingan', pilih ? `${pilih.nama} dipilih dengan harga terendah yang memenuhi spesifikasi` : ganti('')]]} />
      <table className="dok-tabel">
        <thead><tr><th>Uraian</th>{p.penyedia.map((s, n) => <th key={s.id}>Produk {['I', 'II', 'III', 'IV', 'V'][n] ?? n + 1} (Rp)</th>)}</tr></thead>
        <tbody>
          <tr><td>Nama Calon Penyedia</td>{p.penyedia.map((s) => <td key={s.id}>{s.nama}</td>)}</tr>
          {p.item.map((i) => (
            <tr key={i.id}><td>Harga satuan {i.nama} ({i.satuan})</td>
              {p.penyedia.map((s) => { const h = i.harga.find((x) => x.penyedia_id === s.id); return <td key={s.id} className="num">{h ? angkaRupiah(h.harga) : '—'}</td> })}</tr>
          ))}
          <tr className="dok-total"><td>Total penawaran</td>{p.penyedia.map((s) => <td key={s.id} className="num">{angkaRupiah(totalPenawaran(p, s.id))}</td>)}</tr>
          <tr><td>Spesifikasi</td>{p.penyedia.map((s) => <td key={s.id}>{p.spesifikasi || p.item.map((i) => i.spesifikasi).filter(Boolean).join('; ')}</td>)}</tr>
          <tr><td>Estimasi Pengiriman</td>{p.penyedia.map((s) => <td key={s.id}>{s.estimasi_kirim}</td>)}</tr>
          <tr><td>Alamat Calon Penyedia</td>{p.penyedia.map((s) => <td key={s.id}>{s.alamat}</td>)}</tr>
        </tbody>
      </table>
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(d.proyek)} tanggal={p.tanggal_negosiasi ?? p.tanggal_perencanaan} kolom={[{ judul: 'Pelaksana', peran: 'pelaksana' }]} />
      </div>
    </div>
  )
}

function Negosiasi({ d }: { d: D }) {
  const { p } = d
  const s = terpilih(p)
  const total = totalNego(p)
  return (
    <div>
      <KopSekolah proyek={d.proyek} />
      <p className="dok-judul">DOKUMEN NEGOSIASI</p>
      <Identitas d={d} baris={[
        ['Nama Calon Penyedia', ganti(s?.nama)], ['Alamat Calon Penyedia', ganti(s?.alamat)],
        ['Tanggal Terima Barang/Jasa', p.waktu_serah ? formatTanggal(p.waktu_serah) : ganti('')],
        ['Hasil Negosiasi', total !== null ? `Disepakati ${rp(total)}` : ganti('')],
      ]} />
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Nama Produk</th><th>Jumlah (QTY)</th><th>Harga Penawaran (Rp)</th><th>Harga Negosiasi (Rp)</th><th>Jumlah Harga (Rp)</th></tr></thead>
        <tbody>
          {p.item.map((i, n) => {
            const h = s ? i.harga.find((x) => x.penyedia_id === s.id) : undefined
            const akhir = s ? hargaAkhir(i, s.id) : null
            return (
              <tr key={i.id}><td className="dok-tengah">{n + 1}</td><td>{i.nama}</td><td className="dok-tengah">{jml(i.jumlah)} {i.satuan}</td>
                <td className="num">{angkaRupiah(h?.harga ?? null)}</td><td className="num">{angkaRupiah(akhir)}</td><td className="num">{akhir === null ? '—' : angkaRupiah(Math.round(i.jumlah * akhir))}</td></tr>
            )
          })}
          <tr><td colSpan={5}>Biaya pengiriman</td><td className="num">{angkaRupiah(p.biaya_kirim)}</td></tr>
          <tr className="dok-total"><td colSpan={5}>Total</td><td className="num">{angkaRupiah(total)}</td></tr>
        </tbody>
      </table>
      {total !== null && <p>Terbilang: <em>{terbilang(total)}</em></p>}
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(d.proyek)} tanggal={p.tanggal_negosiasi ?? undefined}
          kolom={[{ judul: 'Calon Penyedia', nama: s?.nama }, { judul: 'Pelaksana', peran: 'pelaksana' }]} />
      </div>
    </div>
  )
}

function Pemesanan({ d }: { d: D }) {
  const { p, proyek } = d
  const s = terpilih(p)
  return (
    <div>
      <KopSurat proyek={proyek} />
      <table className="dok-identitas"><tbody>
        <tr><td>Nomor</td><td>:</td><td>{ganti(p.nomor_pemesanan)}</td></tr>
        <tr><td>Lampiran</td><td>:</td><td>1 (satu) berkas daftar pesanan</td></tr>
        <tr><td>Perihal</td><td>:</td><td>Pemesanan {p.kategori}</td></tr>
      </tbody></table>
      <p>Kepada Yth.<br /><strong>{ganti(s?.nama)}</strong><br />di tempat</p>
      <p>Sehubungan dengan pelaksanaan pengadaan barang/jasa Program Revitalisasi Satuan Pendidikan pada {proyek.nama_sekolah} Tahun {proyek.tahun_anggaran}, dengan ini dimohon kepada Saudara untuk menyiapkan barang/jasa sebagaimana daftar berikut:</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Identitas Barang/Jasa (jenis, merk, tipe, model)</th><th>Volume</th><th>Satuan</th><th>Keterangan</th></tr></thead>
        <tbody>{p.item.map((i, n) => <tr key={i.id}><td className="dok-tengah">{n + 1}</td><td>{i.nama}</td><td className="num">{jml(i.jumlah)}</td><td className="dok-tengah">{i.satuan}</td><td>{i.spesifikasi}</td></tr>)}</tbody>
      </table>
      <p>Barang/jasa yang dipesan agar disiapkan sesuai daftar pesanan dengan ketentuan dalam kondisi baru dan baik{p.waktu_serah ? `, diserahkan paling lambat ${formatTanggal(p.waktu_serah)} di ${p.lokasi_serah || proyek.nama_sekolah}` : ''}.</p>
      <p>Demikian surat pesanan ini disampaikan untuk dilaksanakan sebagaimana mestinya. Atas kerja samanya diucapkan terima kasih.</p>
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(proyek)} tanggal={p.tanggal_pemesanan ?? undefined} kolom={[{ judul: 'Pejabat Pengadaan, Kepala Sekolah', peran: 'kepala_sekolah' }]} />
      </div>
    </div>
  )
}

function Pemeriksaan({ d }: { d: D }) {
  const { p, proyek } = d
  const s = terpilih(p)
  return (
    <div>
      <KopSekolah proyek={proyek} />
      <p className="dok-judul">SURAT HASIL PEMERIKSAAN</p>
      <p>Pada hari ini, {p.tanggal_pemeriksaan ? kalimatTanggal(p.tanggal_pemeriksaan) : '…………… tanggal …………… bulan …………… tahun ……………'}, sesuai dengan:</p>
      <table className="dok-identitas"><tbody>
        <tr><td>Nomor Surat Pemesanan</td><td>:</td><td>{ganti(p.nomor_pemesanan)}</td></tr>
        <tr><td>Tanggal</td><td>:</td><td>{p.tanggal_pemesanan ? formatTanggal(p.tanggal_pemesanan) : ganti('')}</td></tr>
        <tr><td>Nama pekerjaan</td><td>:</td><td>Pengadaan {p.kategori} Program Revitalisasi Satuan Pendidikan</td></tr>
        <tr><td>Tahun</td><td>:</td><td>{proyek.tahun_anggaran}</td></tr>
      </tbody></table>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table className="dok-identitas"><tbody>
        <tr><td>Nama</td><td>:</td><td>{ganti(p.pemeriksa)}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>Pemeriksa Barang</td></tr>
        <tr><td>Nama Satuan Pendidikan</td><td>:</td><td>{proyek.nama_sekolah}</td></tr>
        <tr><td>Alamat Satuan Pendidikan</td><td>:</td><td>{alamat(proyek)}</td></tr>
        <tr><td>No. Telepon</td><td>:</td><td>{ganti(proyek.telepon)}</td></tr>
      </tbody></table>
      <p>Telah melakukan pemeriksaan terhadap hasil pekerjaan sesuai surat pemesanan dimaksud dengan rincian berikut:</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Nama Barang/Jasa</th><th>Jumlah</th><th>Spesifikasi</th><th>Kondisi</th><th>Tanggal</th></tr></thead>
        <tbody>{p.item.map((i, n) => (
          <tr key={i.id}><td className="dok-tengah">{n + 1}</td><td>{i.nama}</td><td className="dok-tengah">{jml(i.jumlah)} {i.satuan}</td>
            <td className="dok-tengah">{i.sesuai === null ? '—' : i.sesuai ? 'Sesuai' : 'Belum sesuai'}</td>
            <td className="dok-tengah">{i.kondisi_baik === null ? '—' : i.kondisi_baik ? 'Baik' : 'Rusak'}</td>
            <td className="dok-tengah">{p.tanggal_pemeriksaan ? formatTanggal(p.tanggal_pemeriksaan) : ''}</td></tr>
        ))}</tbody>
      </table>
      <p>Demikian Surat Pemeriksaan Hasil Pekerjaan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana seharusnya.</p>
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(proyek)} tanggal={p.tanggal_pemeriksaan ?? undefined}
          kolom={[{ judul: 'Pihak Kedua (Penyedia)', nama: s?.nama }, { judul: 'Pihak Pertama (Pelaksana)', peran: 'pelaksana' }, { judul: 'Pemeriksa Barang', nama: p.pemeriksa || undefined }]} />
      </div>
    </div>
  )
}

function Bast({ d }: { d: D }) {
  const { p, proyek } = d
  const s = terpilih(p)
  const total = totalNego(p)
  const pelaksana = d.pejabat.find((x) => x.peran === 'pelaksana')
  return (
    <div>
      <KopSekolah proyek={proyek} />
      <p className="dok-judul">BERITA ACARA SERAH TERIMA BARANG/JASA</p>
      <p>Pada hari ini, {p.tanggal_bast ? kalimatTanggal(p.tanggal_bast) : '…………… tanggal …………… bulan …………… tahun ……………'}, kami yang bertanda tangan di bawah ini:</p>
      <table className="dok-identitas"><tbody>
        <tr><td>1. Nama</td><td>:</td><td>{ganti(s?.nama)}, selaku penyedia, selanjutnya disebut <strong>PIHAK PERTAMA</strong></td></tr>
        <tr><td>2. Nama</td><td>:</td><td>{ganti(pelaksana?.nama)}, selaku Pelaksana {proyek.nama_sekolah}, selanjutnya disebut <strong>PIHAK KEDUA</strong></td></tr>
      </tbody></table>
      <p>PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menerima dari PIHAK PERTAMA, barang/jasa sesuai Surat Pemesanan nomor {ganti(p.nomor_pemesanan)}{p.tanggal_pemeriksaan ? ` yang telah diperiksa pada ${formatTanggal(p.tanggal_pemeriksaan)}` : ''} dengan rincian:</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Nama Barang/Jasa</th><th>Jumlah</th><th>Harga Satuan (Rp)</th><th>Jumlah Harga (Rp)</th></tr></thead>
        <tbody>
          {p.item.map((i, n) => {
            const h = s ? hargaAkhir(i, s.id) : null
            return <tr key={i.id}><td className="dok-tengah">{n + 1}</td><td>{i.nama}</td><td className="dok-tengah">{jml(i.jumlah)} {i.satuan}</td><td className="num">{angkaRupiah(h)}</td><td className="num">{h === null ? '—' : angkaRupiah(Math.round(i.jumlah * h))}</td></tr>
          })}
          {p.biaya_kirim > 0 && <tr><td colSpan={4}>Biaya pengiriman</td><td className="num">{angkaRupiah(p.biaya_kirim)}</td></tr>}
          <tr className="dok-total"><td colSpan={4}>Total</td><td className="num">{angkaRupiah(total)}</td></tr>
        </tbody>
      </table>
      <p>Demikian berita acara serah terima ini dibuat dalam rangkap secukupnya untuk dipergunakan sebagaimana mestinya.</p>
      <div className="dok-penutup">
        <BlokTandaTangan pejabat={d.pejabat} lokasi={kota(proyek)} tanggal={p.tanggal_bast ?? undefined}
          kolom={[{ judul: 'Pihak Pertama, Penyedia', nama: s?.nama }, { judul: 'Pihak Kedua, Pelaksana', peran: 'pelaksana' }, { judul: 'Mengetahui, Kepala Sekolah', peran: 'kepala_sekolah' }]} />
      </div>
    </div>
  )
}

const ISI: Record<Dok, (x: { d: D }) => ReactNode> = {
  perencanaan: Perencanaan, pembandingan: Pembandingan, negosiasi: Negosiasi, pemesanan: Pemesanan, pemeriksaan: Pemeriksaan, bast: Bast,
}

export function HalamanCetakPbj() {
  const { id, pbjId, dok } = useParams()
  const qP = useProyek(id)
  const q = usePbj(id!)
  if (qP.isLoading || q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  const p = q.data?.find((x) => x.id === pbjId)
  if (!qP.data || !p) return <p className="list-row text-sm" role="alert">Paket PBJ tidak ditemukan.</p>
  const d: D = { proyek: qP.data.proyek, pejabat: qP.data.pejabat, p }
  const daftar: Dok[] = dok === 'semua' ? URUTAN : URUTAN.includes(dok as Dok) ? [dok as Dok] : []
  if (!daftar.length) return <p className="list-row text-sm" role="alert">Dokumen tidak dikenal.</p>
  const jenis = dok === 'semua' ? `Dokumen PBJ ${p.kategori}` : `${JUDUL[dok as Dok]} ${p.kategori}`
  return (
    <div className="space-y-3">
      <div className="no-print"><Link to={`/proyek/${id}/pbj/${p.id}`} className="btn btn-sm">Kembali ke paket</Link></div>
      <HalamanA4 namaFile={namaFileDokumen(jenis, d.proyek.nama_sekolah)}>
        {daftar.map((k, n) => {
          const Isi = ISI[k]
          return <div key={k} className={n > 0 ? 'dok-halaman-baru' : undefined}><Isi d={d} /></div>
        })}
      </HalamanA4>
    </div>
  )
}
