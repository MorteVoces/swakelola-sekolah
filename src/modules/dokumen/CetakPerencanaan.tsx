// Dokumen perencanaan dari RAB: BOQ (daftar kuantitas tanpa harga), RPD (rencana penggunaan dana; penarikan dana per minggu), RKS.
import { useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { formatRupiah, formatTanggal } from '../../lib/format'
import { terbilang } from '../../lib/terbilang'
import { useRab, type DataRab } from '../ahsp-rab/api-rab'
import { formatDes } from '../ahsp-rab/desimal'
import { LABEL_KATEGORI } from '../ahsp-rab/HalamanRab'
import { keBarisRab, nilaiPerMenu } from '../ahsp-rab/rab-data'
import { usePengawasan } from '../pengawasan/api-pengawasan'
import { KurvaS } from '../pengawasan/KurvaS'
import { ringkasProgres } from '../pengawasan/ringkas'
import { masaPelaksanaan, rencanaDana, RPD_BAWAAN, susunRpd, susunRks, type PengaturanRpd, type RpdMenu } from '../perencanaan/perencanaan-core'
import { simpanRpd, useRpd } from '../perencanaan/api-rpd'
import { useSesi } from '../../auth/useSesi'
import { bacaAngka } from '../../lib/angka-ketik'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { useKerusakan } from '../perencanaan/api-kerusakan'
import { klasifikasiKerusakan, tingkatKerusakan } from '../perencanaan/kerusakan-core'
import { useFoto, useUrlTanda } from '../pengawasan/api-foto'
import { useAnggotaKantor, usePenugasan } from '../tim/api'
import { useProyek } from '../proyek/api'
import { BlokTandaTangan } from './BlokTandaTangan'
import { HalamanA4, KonteksBundel } from './HalamanA4'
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

const PROGRAM: Record<string, string> = { SD: 'SEKOLAH DASAR', SLB: 'SEKOLAH LUAR BIASA', 'TK-PAUD': 'PENDIDIKAN ANAK USIA DINI' }
const des2 = (n: number | null) => (n == null ? '' : n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
/** Angka isian RPD; kosong/tak terbaca = 0 untuk pratinjau (penyimpanan ditolak lebih dulu bila salah). */
const angka = (s: string) => bacaAngka(s).nilai ?? 0
const salahPersen = (s: string) => { const r = bacaAngka(s); return r.salah || r.nilai === null || r.nilai < 0 || r.nilai > 100 }

/** Isian perencana untuk RPD: persen biaya administrasi dan per menu volume/satuan tampilan + mebelair. Pratinjau langsung di bawahnya. */
function PanelRpd({ proyekId, menu, atur, setAtur, isi, setIsi }: {
  proyekId: string; menu: D['rab']['menu']
  atur: Record<keyof PengaturanRpd, string>; setAtur: (a: Record<keyof PengaturanRpd, string>) => void
  isi: Record<string, { volume: string; satuan: string; mebelair: string }>; setIsi: (x: Record<string, { volume: string; satuan: string; mebelair: string }>) => void
}) {
  const qc = useQueryClient()
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const ubahMenu = (id: string, k: 'volume' | 'satuan' | 'mebelair', v: string) => setIsi({ ...isi, [id]: { ...isi[id], [k]: v } })
  async function simpan() {
    const salah = PERSEN.find(([k]) => salahPersen(atur[k]))
    if (salah) { setPesan({ ok: false, teks: `${salah[1]} belum benar (isi 0–100).` }); return }
    const salahMenu = menu.find((m) => bacaAngka(isi[m.id]?.volume ?? '').salah)
    if (salahMenu) { setPesan({ ok: false, teks: `Volume ${salahMenu.nama} belum benar.` }); return }
    setProses(true); setPesan(null)
    try {
      await simpanRpd(proyekId, {
        pengaturan: { persen_perencanaan: angka(atur.persen_perencanaan), persen_pengawasan: angka(atur.persen_pengawasan), persen_pengelolaan: angka(atur.persen_pengelolaan) },
        menu: menu.map((m) => ({ menu_id: m.id, volume: isi[m.id]?.volume ? angka(isi[m.id].volume) || null : null, satuan: isi[m.id]?.satuan || null, mebelair: angka(isi[m.id]?.mebelair ?? '0') })),
      })
      await qc.invalidateQueries({ queryKey: ['rpd', proyekId] })
      setPesan({ ok: true, teks: 'Pengaturan RPD tersimpan.' })
    } catch (e) { setPesan({ ok: false, teks: e instanceof Error ? e.message : 'Gagal menyimpan' }) } finally { setProses(false) }
  }
  const PERSEN: [keyof PengaturanRpd, string][] = [['persen_perencanaan', 'Biaya perencanaan (%)'], ['persen_pengawasan', 'Biaya pengawasan (%)'], ['persen_pengelolaan', 'Biaya pengelolaan (%)']]
  return (
    <div className="no-print card space-y-3 mb-4">
      <p className="text-sm font-semibold">Isian RPD</p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Biaya fisik diambil otomatis dari total RAB (tanpa PPN). Isi persen biaya administrasi dan mebelair per menu; pratinjau di bawah ikut berubah.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        {PERSEN.map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={`rpd-${k}`}>{l}</label>
            <input id={`rpd-${k}`} className="input num" inputMode="decimal" value={atur[k]} onChange={(e) => setAtur({ ...atur, [k]: e.target.value })}
              aria-invalid={salahPersen(atur[k]) || undefined} aria-describedby={salahPersen(atur[k]) ? `rpd-${k}-g` : undefined} />
            {salahPersen(atur[k]) && <p id={`rpd-${k}-g`} className="field-error">Isi angka 0–100</p>}</div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th className="text-left">Menu</th><th>Volume</th><th>Satuan</th><th>Mebelair (Rp)</th></tr></thead>
          <tbody>
            {menu.map((m) => (
              <tr key={m.id}>
                <td>{m.nama}</td>
                <td><input aria-label={`Volume ${m.nama}`} className="input num" inputMode="decimal" placeholder={String(m.jumlah)} value={isi[m.id]?.volume ?? ''} onChange={(e) => ubahMenu(m.id, 'volume', e.target.value)} /></td>
                <td><input aria-label={`Satuan ${m.nama}`} className="input" placeholder={m.satuan} value={isi[m.id]?.satuan ?? ''} onChange={(e) => ubahMenu(m.id, 'satuan', e.target.value)} /></td>
                <td><input aria-label={`Mebelair ${m.nama}`} className="input num" inputMode="numeric" value={isi[m.id]?.mebelair ?? ''} onChange={(e) => ubahMenu(m.id, 'mebelair', e.target.value.replace(/\D/g, ''))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="btn btn-sm" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan pengaturan RPD'}</button>
        {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
      </div>
    </div>
  )
}

/** Rencana Penggunaan Dana format klien (A fisik, B administrasi, C mebelair). */
export function HalamanCetakRpd() {
  const { id } = useParams()
  const q = useRpd(id!)
  const { pengguna } = useSesi()
  const jabatan = useJabatan(id!)
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const [atur, setAtur] = useState<Record<keyof PengaturanRpd, string> | null>(null)
  const [isi, setIsi] = useState<Record<string, { volume: string; satuan: string; mebelair: string }>>({})
  const bundel = useContext(KonteksBundel)
  useEffect(() => {
    if (atur || (!q.data && !q.isError)) return
    const a = q.data?.pengaturan ?? RPD_BAWAAN
    setAtur({ persen_perencanaan: String(a.persen_perencanaan), persen_pengawasan: String(a.persen_pengawasan), persen_pengelolaan: String(a.persen_pengelolaan) })
    setIsi(Object.fromEntries((q.data?.menu ?? []).map((r) => [r.menu_id, { volume: r.volume == null ? '' : String(r.volume), satuan: r.satuan ?? '', mebelair: r.mebelair ? String(r.mebelair) : '' }])))
  }, [q.data, q.isError, atur])
  return (
    <Bingkai jenis="RPD">
      {(d) => {
        if (q.isLoading || !atur) return <div className="card animate-pulse h-40" aria-label="Memuat" />
        const pengaturan: PengaturanRpd = { persen_perencanaan: angka(atur.persen_perencanaan), persen_pengawasan: angka(atur.persen_pengawasan), persen_pengelolaan: angka(atur.persen_pengelolaan) }
        const rpdMenu: RpdMenu[] = Object.entries(isi).map(([menu_id, x]) => ({ menu_id, volume: x.volume ? angka(x.volume) || null : null, satuan: x.satuan || null, mebelair: angka(x.mebelair || '0') }))
        const r = susunRpd({ menu: d.rab.menu, nilai: nilaiPerMenu(d.rab.item, d.rab.komponen), pengaturan, rpdMenu })
        const pr = d.proyek
        const bagian = (judul: string, baris: typeof r.a, sub: string, nilai: number) => [
          <tr key={judul} className="dok-grup"><td colSpan={6}>{judul}</td></tr>,
          ...baris.map((b) => (
            <tr key={judul + b.no}><td className="dok-tengah">{b.no}</td><td>{b.uraian}</td><td className="num">{b.volume == null ? '' : des2(b.volume)}</td>
              <td className="dok-tengah">{b.satuan}</td><td className="num">{b.hargaSatuan == null ? '' : `Rp ${des2(b.hargaSatuan)}`}</td><td className="num">{formatRupiah(b.jumlah)}</td></tr>
          )),
          <tr key={sub} className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>{sub}</td><td className="num">{formatRupiah(nilai)}</td></tr>,
        ]
        return (
          <div>
            {q.isError && <p className="no-print field-error" role="alert">Isian RPD tersimpan tidak bisa dimuat; pratinjau memakai persen bawaan.</p>}
            {boleh && !bundel && <PanelRpd proyekId={id!} menu={[...d.rab.menu].sort((a, b) => a.urutan - b.urutan)} atur={atur} setAtur={setAtur} isi={isi} setIsi={setIsi} />}
            <p className="dok-judul">RENCANA PENGGUNAAN DANA</p>
            <p className="dok-judul" style={{ marginTop: 0 }}>PROGRAM REVITALISASI {PROGRAM[pr.jenjang] ?? 'SATUAN PENDIDIKAN'}</p>
            {pr.status_rab === 'draf' && <p className="dok-draf">DRAF</p>}
            <table className="dok-identitas"><tbody>
              <tr><td>NAMA SATUAN PENDIDIKAN</td><td>:</td><td>{pr.nama_sekolah}</td></tr>
              <tr><td>ALAMAT</td><td>:</td><td>{[pr.provinsi && `Prov ${pr.provinsi}`, pr.kabupaten].filter(Boolean).join(' - ')}</td></tr>
              <tr><td>MASA PELAKSANAAN</td><td>:</td><td>{masaPelaksanaan(pr.durasi_hari)}</td></tr>
            </tbody></table>
            <table className="dok-tabel">
              <thead><tr><th>NO.</th><th>URAIAN PEKERJAAN</th><th>VOLUME</th><th>SATUAN</th><th>HARGA SATUAN</th><th>JUMLAH HARGA</th></tr></thead>
              <tbody>
                <tr><td /><td><strong>REKAPITULASI TOTAL:</strong></td><td /><td /><td /><td /></tr>
                {bagian('A. BIAYA PEMBANGUNAN FISIK', r.a, 'SUB TOTAL A', r.subA)}
                {bagian('B. BIAYA ADMINISTRASI', r.b, 'SUB TOTAL B', r.subB)}
                {bagian('C. BIAYA MEBELAIR', r.c, 'SUB TOTAL C', r.subC)}
                <tr className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>TOTAL KESELURUHAN</td><td className="num">{formatRupiah(r.total)}</td></tr>
                <tr className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>TOTAL KESELURUHAN DIBULATKAN</td><td className="num">{formatRupiah(r.dibulatkan)}</td></tr>
              </tbody>
            </table>
            <p><em>Terbilang: {terbilang(r.dibulatkan)}</em></p>
            <div className="dok-penutup"><BlokTandaTangan kolom={[{ judul: 'Kepala Sekolah', peran: 'kepala_sekolah' }]} pejabat={d.pejabat} lokasi={pr.kabupaten ?? undefined} tanggal={pr.tanggal_mulai ?? undefined} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}

export function HalamanCetakRpdMingguan() {
  return (
    <Bingkai jenis="Rencana Penarikan Dana" perluJadwal>
      {(d, { pg }) => {
        if (!pg || !pg.jadwal.length) return <p>Isi jadwal pekerjaan per item dulu (menu Kurva S &amp; jadwal) untuk menyusun rencana penarikan dana.</p>
        const ring = ringkasProgres(d.rab, { harian: [], kegiatan: [], jadwal: pg.jadwal }, d.proyek, '1900-01-01')
        const total = Number(ring.total)
        const baris = rencanaDana(ring.rencana, total, d.proyek.tanggal_mulai)
        const perBulan = new Map<string, number>()
        for (const b of baris) if (b.mulai) perBulan.set(b.mulai.slice(0, 7), (perBulan.get(b.mulai.slice(0, 7)) ?? 0) + b.nilai)
        return (
          <div>
            <Judul d={d} judul="RENCANA PENARIKAN DANA PER MINGGU" />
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
        const bab = susunRks(d.proyek, [...d.rab.item].sort((a, b) => a.urutan - b.urutan))
        return (
          <div>
            <Judul d={d} judul="RENCANA KERJA DAN SYARAT-SYARAT (RKS)" />
            {bab.map((b, n) => (
              <div key={b.judul} style={{ breakInside: 'avoid' }}>
                <p className="dok-subjudul">{n + 1}. {b.judul}</p>
                {b.lingkup && b.lingkup.length > 0 && (
                  <p style={{ fontSize: '9.5pt' }}>Lingkup pekerjaan (sesuai RAB): {b.lingkup.join('; ')}.</p>
                )}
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
