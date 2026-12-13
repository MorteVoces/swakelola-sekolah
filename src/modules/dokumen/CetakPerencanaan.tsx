// Dokumen perencanaan dari RAB: BOQ (daftar kuantitas tanpa harga), RPD (rencana penarikan dana per minggu), RKS.
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { formatRupiah, formatTanggal } from '../../lib/format'
import { terbilang } from '../../lib/terbilang'
import { useRab, type DataRab } from '../ahsp-rab/api-rab'
import { formatDes } from '../ahsp-rab/desimal'
import { LABEL_KATEGORI } from '../ahsp-rab/HalamanRab'
import { keBarisRab } from '../ahsp-rab/rab-data'
import { usePengawasan } from '../pengawasan/api-pengawasan'
import { KurvaS } from '../pengawasan/KurvaS'
import { ringkasProgres } from '../pengawasan/ringkas'
import { rencanaDana, susunRks } from '../perencanaan/perencanaan-core'
import { useProyek } from '../proyek/api'
import { BlokTandaTangan } from './BlokTandaTangan'
import { HalamanA4 } from './HalamanA4'
import { KopSekolah } from './KopSekolah'
import { namaFileDokumen } from './nama-file'

const TTD = [{ judul: 'Ketua P2SP', peran: 'ketua_p2sp' as const }, { judul: 'Kepala Sekolah', peran: 'kepala_sekolah' as const }]
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

interface D { proyek: Proyek; pejabat: PejabatProyek[]; rab: DataRab }

function Bingkai({ jenis, perluJadwal, children }: { jenis: string; perluJadwal?: boolean; children: (d: D, x: { pg?: ReturnType<typeof usePengawasan>['data'] }) => ReactNode }) {
  const { id } = useParams()
  const qP = useProyek(id)
  const qR = useRab(id)
  const qG = usePengawasan(id!)
  if (qP.isLoading || qR.isLoading || (perluJadwal && qG.isLoading)) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qP.data || !qR.data) return <p className="list-row text-sm" role="alert">Data tidak bisa dimuat.</p>
  const d = { proyek: qP.data.proyek, pejabat: qP.data.pejabat, rab: qR.data }
  return <HalamanA4 namaFile={namaFileDokumen(jenis, d.proyek.nama_sekolah)}>{children(d, { pg: qG.data })}</HalamanA4>
}

function Judul({ d, judul }: { d: D; judul: string }) {
  return (
    <>
      <KopSekolah proyek={d.proyek} />
      <p className="dok-judul">{judul}</p>
      {d.proyek.status_rab === 'draf' && <p className="dok-draf">DRAF</p>}
    </>
  )
}

export function HalamanCetakBoq() {
  return (
    <Bingkai jenis="BOQ">
      {(d) => {
        const baris = keBarisRab(d.rab.item, d.rab.komponen)
        return (
          <div>
            <Judul d={d} judul="DAFTAR KUANTITAS PEKERJAAN (BILL OF QUANTITY)" />
            <table className="dok-tabel">
              <thead><tr><th>No</th><th>Uraian Pekerjaan</th><th>Volume</th><th>Sat</th><th>Keterangan</th></tr></thead>
              <tbody>
                {[...d.rab.menu].sort((a, b) => a.urutan - b.urutan).map((m) => [
                  <tr key={m.id} className="dok-grup"><td colSpan={5}>{LABEL_KATEGORI[m.kategori]} · {m.nama} ({m.jumlah} {m.satuan})</td></tr>,
                  ...baris.filter((b) => b.menu_id === m.id).map((b, n) => (
                    <tr key={b.id}><td className="dok-tengah">{n + 1}</td><td>{b.uraian}</td>
                      <td className="num">{formatDes(b.volume)}</td><td className="dok-tengah">{b.satuan}</td><td /></tr>
                  )),
                ])}
              </tbody>
            </table>
            <div className="dok-penutup"><BlokTandaTangan kolom={TTD} pejabat={d.pejabat} lokasi={d.proyek.kabupaten ?? undefined} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}

export function HalamanCetakRpd() {
  return (
    <Bingkai jenis="RPD" perluJadwal>
      {(d, { pg }) => {
        if (!pg || !pg.jadwal.length) return <p>Isi jadwal pekerjaan per item dulu (menu Kurva S &amp; jadwal) untuk menyusun RPD.</p>
        const ring = ringkasProgres(d.rab, { harian: [], kegiatan: [], jadwal: pg.jadwal }, d.proyek, '1900-01-01')
        const total = Number(ring.total)
        const baris = rencanaDana(ring.rencana, total, d.proyek.tanggal_mulai)
        const perBulan = new Map<string, number>()
        for (const b of baris) if (b.mulai) perBulan.set(b.mulai.slice(0, 7), (perBulan.get(b.mulai.slice(0, 7)) ?? 0) + b.nilai)
        return (
          <div>
            <Judul d={d} judul="RENCANA PENARIKAN DANA (RPD)" />
            <p>Nilai RAB {formatRupiah(total)} (<em>{terbilang(total)}</em>), dibagi per minggu mengikuti bobot rencana jadwal pelaksanaan.</p>
            <table className="dok-tabel">
              <thead><tr><th>Minggu</th><th>Periode</th><th>Bobot rencana</th><th>Rencana dana (Rp)</th><th>Kumulatif (Rp)</th><th>Kumulatif</th></tr></thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.minggu}><td className="dok-tengah">{b.minggu}</td><td className="dok-tengah">{b.mulai ? `${formatTanggal(b.mulai)} – ${formatTanggal(b.selesai)}` : '—'}</td>
                    <td className="num">{b.bobot.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td><td className="num">{formatRupiah(b.nilai)}</td>
                    <td className="num">{formatRupiah(b.kumulatif)}</td><td className="num">{b.kumulatifPersen.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td></tr>
                ))}
                <tr className="dok-total"><td colSpan={3}>Jumlah</td><td className="num">{formatRupiah(total)}</td><td colSpan={2} /></tr>
              </tbody>
            </table>
            <p className="dok-subjudul">Rekap per bulan</p>
            <table className="dok-tabel">
              <thead><tr><th>Bulan</th><th>Rencana dana (Rp)</th></tr></thead>
              <tbody>{[...perBulan].map(([b, n]) => { const [y, m] = b.split('-').map(Number); return <tr key={b}><td>{BULAN[m - 1]} {y}</td><td className="num">{formatRupiah(n)}</td></tr> })}</tbody>
            </table>
            <KurvaS rencana={ring.rencana} realisasi={[]} mingguSekarang={0} cetak />
            <div className="dok-penutup"><BlokTandaTangan kolom={TTD} pejabat={d.pejabat} lokasi={d.proyek.kabupaten ?? undefined} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}

export function HalamanCetakRks() {
  return (
    <Bingkai jenis="RKS">
      {(d) => {
        const bab = susunRks(d.proyek, keBarisRab(d.rab.item, d.rab.komponen).map((b) => b.uraian))
        return (
          <div>
            <Judul d={d} judul="RENCANA KERJA DAN SYARAT-SYARAT (RKS)" />
            {bab.map((b, n) => (
              <div key={b.judul} style={{ breakInside: 'avoid' }}>
                <p className="dok-subjudul">{n + 1}. {b.judul}</p>
                <ol style={{ paddingLeft: '6mm', listStyle: 'decimal' }}>{b.poin.map((p) => <li key={p}>{p}</li>)}</ol>
              </div>
            ))}
            <div className="dok-penutup"><BlokTandaTangan kolom={TTD} pejabat={d.pejabat} lokasi={d.proyek.kabupaten ?? undefined} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}
