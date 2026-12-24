// LPJ keuangan final: ringkasan pertanggungjawaban dana bantuan + lampiran BKU per bulan.
// Semua angka dihitung dari transaksi tercatat (buku resmi), bukan dari RAB.
import { useParams } from 'react-router-dom'
import { GalatMuat } from '../../layout/GalatMuat'
import { angkaRupiah, formatRupiah, formatTanggal } from '../../lib/format'
import { terbilang } from '../../lib/terbilang'
import { useRab } from '../ahsp-rab/api-rab'
import { useCco } from '../cco/api-cco'
import { anggaranPerKomponen } from '../keuangan/anggaran-core'
import { kaitanTransaksi, sebutBukti } from '../keuangan/bukti-core'
import { denganNomor } from '../keuangan/kuitansi-core'
import { akhirBulan } from '../keuangan/tutup-core'
import { hariIniIso } from '../pengawasan/ringkas'
import { useKeuangan } from '../keuangan/api-keuangan'
import { bukuKas, rekapLpj } from '../keuangan/keuangan-core'
import { usePbj } from '../pbj/api-pbj'
import { langkahPbj } from '../pbj/pbj-core'
import { useProyek } from '../proyek/api'
import { tanggalSelesai } from '../proyek/proyek-core'
import { BlokTandaTangan } from './BlokTandaTangan'
import { HalamanA4 } from './HalamanA4'
import { KopSekolah } from './KopSekolah'
import { JudulDok } from './TeksUbah'
import { namaFileDokumen } from './nama-file'

const rp = (n: number) => formatRupiah(n)
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const namaBulan = (b: string) => { const [y, m] = b.split('-').map(Number); return `${BULAN[m - 1]} ${y}` }
const TTD = [
  { judul: 'Bendahara', peran: 'bendahara' as const },
  { judul: 'Ketua P2SP', peran: 'ketua_p2sp' as const },
  { judul: 'Kepala Sekolah', peran: 'kepala_sekolah' as const },
]

export function HalamanCetakLpj() {
  const { id } = useParams()
  const qP = useProyek(id)
  const qK = useKeuangan(id!)
  const qR = useRab(id!)
  const qB = usePbj(id!)
  const qC = useCco(id!)
  if (qP.isLoading || qK.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qP.data || !qK.data) return <GalatMuat teks="Data tidak bisa dimuat." />
  const { proyek, pejabat } = qP.data
  const k = { ...qK.data, transaksi: denganNomor(qK.data.transaksi) }
  const tglTrx = k.transaksi.map((t) => t.tanggal).concat(k.pajak.flatMap((p) => (p.disetor_pada ? [p.disetor_pada] : []))).sort()
  const selesai = proyek.tanggal_mulai && proyek.durasi_hari ? tanggalSelesai(proyek.tanggal_mulai, proyek.durasi_hari) : null
  const hariIni = hariIniIso()
  // Posisi laporan: hari ini selama pekerjaan berjalan, lalu berhenti di tanggal selesai; tidak pernah tanggal yang belum terjadi
  const sampai = [selesai && selesai < hariIni ? selesai : hariIni, tglTrx[tglTrx.length - 1] ?? ''].sort().pop()!
  const r = rekapLpj(k.transaksi, k.pajak, sampai)
  if (qR.isLoading || qC.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qR.data || !qC.data) return <GalatMuat teks="RAB tidak bisa dimuat." />
  const komponen = anggaranPerKomponen(qR.data, qC.data, k.transaksi)
  const kaitan = kaitanTransaksi(k)
  const pbjPerTrx = new Map((qB.data ?? []).filter((p) => p.transaksi_id).map((p) => [p.transaksi_id!, p]))
  const keluar = k.transaksi.filter((t) => t.jenis === 'keluar').sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))
  const totalAnggaran = komponen.reduce((a, b) => a + b.anggaran, 0)

  return (
    <HalamanA4 namaFile={namaFileDokumen('LPJ Keuangan', proyek.nama_sekolah)}>
      <KopSekolah proyek={proyek} />
      <JudulDok teks={`LAPORAN PERTANGGUNGJAWABAN PENGGUNAAN DANA\nPROGRAM REVITALISASI SATUAN PENDIDIKAN TAHUN ${proyek.tahun_anggaran}`} />
      <table className="dok-identitas"><tbody>
        <tr><td>Nomor SK / PKS</td><td>:</td><td>{proyek.nomor_sk ?? '—'} / {proyek.nomor_pks ?? '—'}</td></tr>
        <tr><td>Nilai bantuan</td><td>:</td><td>{rp(proyek.nilai_bantuan)}</td></tr>
        <tr><td>Masa pelaksanaan</td><td>:</td><td>{proyek.tanggal_mulai ? `${formatTanggal(proyek.tanggal_mulai)} s.d. ${selesai ? formatTanggal(selesai) : '—'}` : '—'}</td></tr>
        <tr><td>Posisi laporan</td><td>:</td><td>{formatTanggal(sampai)}</td></tr>
      </tbody></table>

      <p className="dok-subjudul">1. Penerimaan dana</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Tanggal</th><th>Uraian</th><th>Jumlah (Rp)</th></tr></thead>
        <tbody>
          {k.transaksi.filter((t) => t.jenis === 'masuk').sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map((t, n) => (
            <tr key={t.id}><td className="dok-tengah">{n + 1}</td><td className="dok-tengah">{formatTanggal(t.tanggal)}</td><td>{t.uraian}</td><td className="num">{angkaRupiah(t.nominal)}</td></tr>
          ))}
          <tr className="dok-total"><td colSpan={3}>Jumlah penerimaan</td><td className="num">{angkaRupiah(r.masuk)}</td></tr>
        </tbody>
      </table>

      <p className="dok-subjudul">2. Penggunaan dana per komponen</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Komponen</th><th>Anggaran RAB (Rp)</th><th>Realisasi (Rp)</th><th>% dari penerimaan</th></tr></thead>
        <tbody>
          {komponen.map((x, n) => (
            <tr key={x.kunci}><td className="dok-tengah">{n + 1}</td><td>{x.label}</td>
              <td className="num">{angkaRupiah(x.anggaran)}</td>
              <td className="num">{angkaRupiah(x.realisasi)}</td><td className="num">{r.masuk ? `${(Math.round((x.realisasi / r.masuk) * 1000) / 10).toLocaleString('id-ID')}%` : '—'}</td></tr>
          ))}
          <tr className="dok-total"><td colSpan={2}>Jumlah pengeluaran</td><td className="num">{angkaRupiah(totalAnggaran)}</td><td className="num">{angkaRupiah(r.keluar)}</td><td className="num">{r.masuk ? `${(Math.round((r.keluar / r.masuk) * 1000) / 10).toLocaleString('id-ID')}%` : '—'}</td></tr>
        </tbody>
      </table>

      <p className="dok-subjudul">3. Posisi kas dan pajak</p>
      <table className="dok-tabel"><tbody>
        <tr><td>Saldo bank</td><td className="num">{rp(r.saldoBank)}</td></tr>
        <tr><td>Saldo kas tunai</td><td className="num">{rp(r.saldoTunai)}</td></tr>
        <tr className="dok-total"><td>Saldo Buku Kas Umum</td><td className="num">{rp(r.saldoBku)}</td></tr>
        <tr><td>Pajak dipungut</td><td className="num">{rp(r.pajak.dipungut)}</td></tr>
        <tr><td>Pajak disetor ke kas negara</td><td className="num">{rp(r.pajak.disetor)}</td></tr>
        <tr><td>Pajak belum disetor</td><td className="num">{rp(r.pajak.belum)}</td></tr>
        <tr className="dok-total"><td>Sisa dana bantuan</td><td className="num">{rp(r.sisaDana)}</td></tr>
      </tbody></table>
      <p>Sisa dana bantuan sebesar {rp(r.sisaDana)} (<em>{terbilang(r.sisaDana)}</em>).</p>

      <p className="dok-subjudul">4. Rekapitulasi per bulan</p>
      <table className="dok-tabel">
        <thead><tr><th>Bulan</th><th>Penerimaan (Rp)</th><th>Pengeluaran (Rp)</th><th>Saldo akhir (Rp)</th></tr></thead>
        <tbody>{r.perBulan.map((b) => <tr key={b.bulan}><td>{namaBulan(b.bulan)}</td><td className="num">{angkaRupiah(b.masuk)}</td><td className="num">{angkaRupiah(b.keluar)}</td><td className="num">{angkaRupiah(b.saldo)}</td></tr>)}</tbody>
      </table>
      <p className="text-xs">Penerimaan dan pengeluaran per bulan termasuk pajak yang dipungut dan disetor; pindah buku antara bank dan kas tunai tidak dihitung.</p>

      <p className="dok-subjudul">5. Daftar bukti pengeluaran</p>
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Tanggal</th><th>No. bukti</th><th>Uraian</th><th>Bukti</th><th>PBJ</th><th>Jumlah (Rp)</th></tr></thead>
        <tbody>
          {keluar.map((t, n) => {
            const pbj = pbjPerTrx.get(t.id)
            const l = pbj ? langkahPbj(pbj).filter((x) => x.selesai).length : 0
            return (
              <tr key={t.id}><td className="dok-tengah">{n + 1}</td><td className="dok-tengah">{formatTanggal(t.tanggal)}</td><td>{t.nomor_bukti}</td><td>{t.uraian}</td>
                <td>{sebutBukti(t, kaitan)}</td><td className="dok-tengah">{pbj ? `${l}/7` : '—'}</td><td className="num">{angkaRupiah(t.nominal)}</td></tr>
            )
          })}
          <tr className="dok-total"><td colSpan={6}>Jumlah</td><td className="num">{angkaRupiah(r.keluar)}</td></tr>
        </tbody>
      </table>

      <p>Kami yang bertanda tangan di bawah ini menyatakan bahwa dana bantuan Program Revitalisasi Satuan Pendidikan telah digunakan sesuai peruntukannya, dan seluruh bukti pengeluaran disimpan oleh sekolah untuk keperluan pemeriksaan.</p>
      <div className="dok-penutup"><BlokTandaTangan kolom={TTD} pejabat={pejabat} lokasi={proyek.kabupaten ?? undefined} tanggal={sampai} /></div>

      {r.perBulan.map((b) => {
        const akhir = akhirBulan(b.bulan)
        const buku = bukuKas(k.transaksi, 'semua', `${b.bulan}-01`, akhir, k.pajak)
        return (
          <div key={b.bulan} className="dok-halaman-baru">
            <JudulDok kunci={`judul-bku-${b.bulan}`} teks={`LAMPIRAN · BUKU KAS UMUM\nBULAN ${namaBulan(b.bulan).toUpperCase()}`} />
            <table className="dok-tabel">
              <thead><tr><th>Tanggal</th><th>No. bukti</th><th>Uraian</th><th>Debet (Rp)</th><th>Kredit (Rp)</th><th>Saldo (Rp)</th></tr></thead>
              <tbody>
                <tr><td /><td /><td>Saldo awal</td><td /><td /><td className="num">{angkaRupiah(buku.saldoAwal)}</td></tr>
                {buku.baris.map((x) => (
                  <tr key={x.id}><td className="dok-tengah">{formatTanggal(x.tanggal)}</td><td>{x.nomor_bukti}</td><td>{x.uraian}</td>
                    <td className="num">{x.debet ? angkaRupiah(x.debet) : ''}</td><td className="num">{x.kredit ? angkaRupiah(x.kredit) : ''}</td><td className="num">{angkaRupiah(x.saldo)}</td></tr>
                ))}
                <tr className="dok-total"><td colSpan={3}>Jumlah</td><td className="num">{angkaRupiah(buku.totalDebet)}</td><td className="num">{angkaRupiah(buku.totalKredit)}</td><td className="num">{angkaRupiah(buku.saldoAkhir)}</td></tr>
              </tbody>
            </table>
          </div>
        )
      })}
    </HalamanA4>
  )
}
