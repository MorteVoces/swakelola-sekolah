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
import { useKerusakan } from '../perencanaan/api-kerusakan'
import { klasifikasiKerusakan, tingkatKerusakan } from '../perencanaan/kerusakan-core'
import { useFoto, useUrlTanda } from '../pengawasan/api-foto'
import { useAnggotaKantor, usePenugasan } from '../tim/api'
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

function FotoRuang0({ proyekId, menuId, nama }: { proyekId: string; menuId: string; nama: string }) {
  const f = useFoto(proyekId)
  const foto = (f.data ?? []).filter((x) => x.menu_id === menuId && x.tahap === 'nol')
    .sort((a, b) => (a.arah ?? 9) - (b.arah ?? 9)).slice(0, 6)
  const url = useUrlTanda(foto.map((x) => x.path_thumb).filter((x): x is string => !!x))
  if (!foto.length) return <p>Belum ada foto kondisi (tahap 0%) untuk ruang ini.</p>
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2mm' }}>
      {foto.map((x) => {
        const src = x.path_thumb ? url.data?.get(x.path_thumb) : undefined
        return (
          <figure key={x.id} style={{ margin: 0 }}>
            {src ? <img src={src} alt={`${nama} · kondisi · arah ${x.arah ?? '-'}`} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' }} /> : <div style={{ aspectRatio: '4 / 3' }} />}
            <figcaption style={{ fontSize: '8pt', textAlign: 'center' }}>Arah {x.arah ?? '-'}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

export function HalamanCetakKerusakan() {
  const { id } = useParams()
  const qK = useKerusakan(id!)
  const qT = usePenugasan(id!)
  const qA = useAnggotaKantor()
  return (
    <Bingkai jenis="Analisis Kerusakan">
      {(d) => {
        const ada = [...d.rab.menu].sort((a, b) => a.urutan - b.urutan).flatMap((m) => {
          const k = qK.data?.find((x) => x.menu_id === m.id)
          return k ? [{ m, k }] : []
        })
        const idPerencana = (qT.data ?? []).find((x) => x.jabatan === 'perencana')?.pengguna_id
        const perencana = (qA.data ?? []).find((x) => x.id === idPerencana)?.nama
        if (!ada.length) return <p>Belum ada analisis kerusakan yang diisi.</p>
        return (
          <div>
            <Judul d={d} judul="ANALISIS KERUSAKAN DAN KONDISI EKSISTING BANGUNAN" />
            <table className="dok-tabel">
              <thead><tr><th>No</th><th>Ruang</th><th>Tanggal survei</th><th>Tingkat kerusakan</th><th>Klasifikasi</th></tr></thead>
              <tbody>{ada.map(({ m, k }, n) => { const p = tingkatKerusakan(k.komponen); return <tr key={m.id}><td className="dok-tengah">{n + 1}</td><td>{LABEL_KATEGORI[m.kategori]} · {m.nama}</td><td className="dok-tengah">{formatTanggal(k.tanggal_survei)}</td><td className="num">{p.toLocaleString('id-ID')}%</td><td className="dok-tengah">{klasifikasiKerusakan(p)}</td></tr> })}</tbody>
            </table>
            <p className="text-xs">Klasifikasi: ≤30% rusak ringan, &gt;30–45% rusak sedang, &gt;45–65% rusak berat, &gt;65% rusak total.</p>
            {ada.map(({ m, k }, n) => {
              const p = tingkatKerusakan(k.komponen)
              return (
                <div key={m.id} className="dok-halaman-baru">
                  <p className="dok-subjudul">{n + 1}. {LABEL_KATEGORI[m.kategori]} · {m.nama}</p>
                  <p><strong>Kondisi eksisting:</strong> {k.kondisi_eksisting || '—'}</p>
                  <table className="dok-tabel">
                    <thead><tr><th>No</th><th>Komponen</th><th>Bobot (%)</th><th>Rusak (%)</th><th>Nilai kerusakan (%)</th><th>Keterangan</th></tr></thead>
                    <tbody>
                      {k.komponen.map((c, i) => <tr key={i}><td className="dok-tengah">{i + 1}</td><td>{c.nama}</td><td className="num">{c.bobot.toLocaleString('id-ID')}</td><td className="num">{c.rusak.toLocaleString('id-ID')}</td><td className="num">{((c.bobot * c.rusak) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}</td><td>{c.keterangan}</td></tr>)}
                      <tr className="dok-total"><td colSpan={4}>Tingkat kerusakan</td><td className="num">{p.toLocaleString('id-ID')}%</td><td>{klasifikasiKerusakan(p)}</td></tr>
                    </tbody>
                  </table>
                  <p className="dok-subjudul">Foto kondisi</p>
                  <FotoRuang0 proyekId={d.proyek.id} menuId={m.id} nama={m.nama} />
                </div>
              )
            })}
            <div className="dok-penutup"><BlokTandaTangan pejabat={d.pejabat} lokasi={d.proyek.kabupaten ?? undefined}
              kolom={[{ judul: 'Perencana', nama: perencana }, { judul: 'Kepala Sekolah', peran: 'kepala_sekolah' }]} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}
