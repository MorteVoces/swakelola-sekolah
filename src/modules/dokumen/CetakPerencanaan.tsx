// Dokumen perencanaan dari RAB: BOQ (daftar kuantitas tanpa harga), RPD (rencana penggunaan dana; penarikan dana per minggu), RKS.
import { GalatMuat } from '../../layout/GalatMuat'
import { InputRupiah } from '../../layout/InputRupiah'
import { useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { angkaRupiah, formatRupiah, satuanTampil, formatTanggal } from '../../lib/format'
import { terbilang } from '../../lib/terbilang'
import { useRab, type DataRab } from '../ahsp-rab/api-rab'
import { formatDes } from '../ahsp-rab/desimal'
import { LABEL_KATEGORI } from '../ahsp-rab/rab-tabel-core'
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
import { adaTahap2, KELAS_RUSAK, klasifikasiKerusakan, rusakKomponen, sistemKomponen, tingkatKerusakan, type KomponenRusak } from '../perencanaan/kerusakan-core'
import { keKolomBlok, usePenandaTangan, useTtdDokumen, type KolomTtd } from './api-ttd'
import { PanelTtd } from './PanelTtd'
import { useSimpanOtomatis } from '../../lib/useSimpanOtomatis'
import { StatusSimpanOtomatis } from '../../layout/StatusSimpan'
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

function Bingkai({ jenis, perluJadwal, orientasi, children }: { jenis: string; perluJadwal?: boolean; orientasi?: 'portrait' | 'landscape'; children: (d: D, x: { pg?: ReturnType<typeof usePengawasan>['data'] }) => ReactNode }) {
  const { id } = useParams()
  const qP = useProyek(id)
  const qR = useRab(id)
  const qG = usePengawasan(id!)
  if (qP.isLoading || qR.isLoading || (perluJadwal && qG.isLoading)) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qP.data || !qR.data) return <GalatMuat teks="Data tidak bisa dimuat." />
  const d = { proyek: qP.data.proyek, pejabat: qP.data.pejabat, rab: qR.data }
  return <HalamanA4 namaFile={namaFileDokumen(jenis, d.proyek.nama_sekolah)} orientasi={orientasi}>{children(d, { pg: qG.data })}</HalamanA4>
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
                      <td className="num">{formatDes(b.volume)}</td><td className="dok-tengah">{satuanTampil(b.satuan)}</td><td /></tr>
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
const PERSEN: [keyof PengaturanRpd, string][] = [['persen_perencanaan', 'Biaya perencanaan (%)'], ['persen_pengawasan', 'Biaya pengawasan (%)'], ['persen_pengelolaan', 'Biaya pengelolaan (%)']]

function PanelRpd({ proyekId, menu, atur, setAtur, isi, setIsi }: {
  proyekId: string; menu: D['rab']['menu']
  atur: Record<keyof PengaturanRpd, string>; setAtur: (a: Record<keyof PengaturanRpd, string>) => void
  isi: Record<string, { volume: string; satuan: string; mebelair: string }>; setIsi: (x: Record<string, { volume: string; satuan: string; mebelair: string }>) => void
}) {
  const qc = useQueryClient()
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const ubahMenu = (id: string, k: 'volume' | 'satuan' | 'mebelair', v: string) => setIsi({ ...isi, [id]: { ...isi[id], [k]: v } })
  const cekGalat = (a: typeof atur, x: typeof isi) => {
    const salah = PERSEN.find(([k]) => salahPersen(a[k]))
    if (salah) return `${salah[1]} belum benar (isi 0–100).`
    const salahMenu = menu.find((m) => bacaAngka(x[m.id]?.volume ?? '').salah)
    return salahMenu ? `Volume ${salahMenu.nama} belum benar.` : null
  }
  // Simpan otomatis bila isian sah; tombol tetap ada untuk menyimpan seketika & menampilkan galat.
  const otomatis = useSimpanOtomatis({
    nilai: { atur, isi },
    valid: cekGalat(atur, isi) === null,
    label: 'Pengaturan RPD',
    pulihkan: (v) => { setAtur(v.atur); setIsi(v.isi) },
    simpan: async ({ atur: a, isi: x }) => {
      await simpanRpd(proyekId, {
        pengaturan: { persen_perencanaan: angka(a.persen_perencanaan), persen_pengawasan: angka(a.persen_pengawasan), persen_pengelolaan: angka(a.persen_pengelolaan) },
        menu: menu.map((m) => ({ menu_id: m.id, volume: x[m.id]?.volume ? angka(x[m.id].volume) || null : null, satuan: x[m.id]?.satuan || null, mebelair: angka(x[m.id]?.mebelair ?? '0') })),
      })
      await qc.invalidateQueries({ queryKey: ['rpd', proyekId] })
    },
  })
  const proses = otomatis.status === 'menyimpan'
  async function simpan() {
    const g = cekGalat(atur, isi)
    setPesan(g ? { ok: false, teks: g } : null)
    if (!g) await otomatis.simpanSekarang()
  }
  return (
    <div className="no-print card space-y-3 mb-4">
      <p className="text-sm font-semibold">Isian RPD</p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Biaya fisik diambil otomatis dari total RAB (tanpa PPN). Isi persen biaya administrasi dan mebelair per ruang; pratinjau di bawah ikut berubah.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        {PERSEN.map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={`rpd-${k}`}>{l}</label>
            <input id={`rpd-${k}`} className="input num" inputMode="decimal" value={atur[k]} onChange={(e) => setAtur({ ...atur, [k]: e.target.value })}
              aria-invalid={salahPersen(atur[k]) || undefined} aria-describedby={salahPersen(atur[k]) ? `rpd-${k}-g` : undefined} />
            {salahPersen(atur[k]) && <p id={`rpd-${k}-g`} className="field-error">Isi angka 0–100</p>}</div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="tabel tabel-rupiah tabel-isian w-full text-sm">
          <thead><tr><th className="kiri">Ruang</th><th>Volume</th><th>Satuan</th><th>Mebelair (Rp)</th></tr></thead>
          <tbody>
            {menu.map((m) => (
              <tr key={m.id}>
                <td className="kiri">{m.nama}</td>
                <td><input aria-label={`Volume ${m.nama}`} className="input text-center" inputMode="decimal" placeholder={String(m.jumlah)} value={isi[m.id]?.volume ?? ''} onChange={(e) => ubahMenu(m.id, 'volume', e.target.value)} /></td>
                <td><input aria-label={`Satuan ${m.nama}`} className="input" placeholder={m.satuan} value={isi[m.id]?.satuan ?? ''} onChange={(e) => ubahMenu(m.id, 'satuan', e.target.value)} /></td>
                <td><InputRupiah tanpaRp aria-label={`Mebelair ${m.nama}`} value={isi[m.id]?.mebelair ?? ''} onChange={(e) => ubahMenu(m.id, 'mebelair', e.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="btn btn-sm" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan pengaturan RPD'}</button>
        {pesan ? <p className="field-error" role="alert">{pesan.teks}</p> : <StatusSimpanOtomatis status={otomatis.status} pesan={otomatis.pesan} />}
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
            <tr key={judul + b.no}><td className="dok-tengah">{b.no}</td><td>{b.uraian}</td><td className="dok-tengah">{b.volume == null ? '' : des2(b.volume)}</td>
              <td className="dok-tengah">{satuanTampil(b.satuan)}</td><td className="dok-tengah">{b.hargaSatuan == null ? '' : des2(b.hargaSatuan)}</td><td className="num">{angkaRupiah(b.jumlah)}</td></tr>
          )),
          <tr key={sub} className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>{sub}</td><td className="num">{angkaRupiah(nilai)}</td></tr>,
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
              <thead><tr><th>NO.</th><th>URAIAN PEKERJAAN</th><th>VOLUME</th><th>SATUAN</th><th>HARGA SATUAN (Rp)</th><th>JUMLAH HARGA (Rp)</th></tr></thead>
              <tbody>
                <tr><td /><td><strong>REKAPITULASI TOTAL:</strong></td><td /><td /><td /><td /></tr>
                {bagian('A. BIAYA PEMBANGUNAN FISIK', r.a, 'SUB TOTAL A', r.subA)}
                {bagian('B. BIAYA ADMINISTRASI', r.b, 'SUB TOTAL B', r.subB)}
                {bagian('C. BIAYA MEBELAIR', r.c, 'SUB TOTAL C', r.subC)}
                <tr className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>TOTAL KESELURUHAN</td><td className="num">{angkaRupiah(r.total)}</td></tr>
                <tr className="dok-total"><td colSpan={5} style={{ textAlign: 'right' }}>TOTAL KESELURUHAN DIBULATKAN</td><td className="num">{angkaRupiah(r.dibulatkan)}</td></tr>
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
        if (!pg || !pg.jadwal.length) return <p>Isi jadwal pekerjaan per item dulu (halaman Kurva S) untuk menyusun rencana penarikan dana.</p>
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
                    <td className="num">{b.bobot.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td><td className="num">{angkaRupiah(b.nilai)}</td>
                    <td className="num">{angkaRupiah(b.kumulatif)}</td><td className="num">{b.kumulatifPersen.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td></tr>
                ))}
                <tr className="dok-total"><td colSpan={3}>Jumlah</td><td className="num">{angkaRupiah(total)}</td><td colSpan={2} /></tr>
              </tbody>
            </table>
            <p className="dok-subjudul">Rekap per bulan</p>
            <table className="dok-tabel">
              <thead><tr><th>Bulan</th><th>Rencana dana (Rp)</th></tr></thead>
              <tbody>{[...perBulan].map(([b, n]) => { const [y, m] = b.split('-').map(Number); return <tr key={b}><td>{BULAN[m - 1]} {y}</td><td className="num">{angkaRupiah(n)}</td></tr> })}</tbody>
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

const fk = (f: number) => f.toFixed(2).replace('.', ',')
function kelompokSistem(k: KomponenRusak[]) {
  const urut = ['Struktur', 'Arsitektur', 'Utilitas'] as const
  return urut.map((sistem) => ({ sistem, komponen: k.filter((c) => sistemKomponen(c.nama) === sistem) })).filter((g) => g.komponen.length)
}
const p2 = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })

/** Susunan tanda tangan bawaan formulir kerusakan: petugas survei, kepala sekolah, dinas. */
export const TTD_KERUSAKAN_BAWAAN = (kabupaten?: string | null): KolomTtd[] => [
  { judul: 'Petugas Survei', sumber: 'perencana' },
  { pengantar: 'Mengetahui,', judul: 'Kepala Sekolah', sumber: 'peran', peran: 'kepala_sekolah' },
  { pengantar: 'Mengetahui,', judul: `Kepala Dinas Pendidikan ${kabupaten || 'Kabupaten/Kota'}`, sumber: 'tulis' },
]

/** Formulir Penilaian Kerusakan Bangunan (format PUPR): tahap 1 visual, tahap 2 volume per tingkat kerusakan. */
export function HalamanCetakKerusakan() {
  const { id } = useParams()
  const qK = useKerusakan(id!)
  const qT = usePenugasan(id!)
  const qA = useAnggotaKantor()
  const qD = usePenandaTangan()
  const qS = useTtdDokumen(id!, 'kerusakan')
  const { pengguna } = useSesi()
  const jabatan = useJabatan(id!)
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const bundel = useContext(KonteksBundel)
  const [ubahan, setUbahan] = useState<KolomTtd[] | null>(null)
  return (
    <Bingkai jenis="Penilaian Kerusakan" orientasi="landscape">
      {(d) => {
        const ada = [...d.rab.menu].sort((a, b) => a.urutan - b.urutan).flatMap((m) => {
          const k = qK.data?.find((x) => x.menu_id === m.id)
          return k ? [{ m, k }] : []
        })
        const idPerencana = (qT.data ?? []).find((x) => x.jabatan === 'perencana')?.pengguna_id
        const perencana = (qA.data ?? []).find((x) => x.id === idPerencana)?.nama
        const kolomTtd = ubahan ?? qS.data ?? TTD_KERUSAKAN_BAWAAN(d.proyek.kabupaten)
        if (!ada.length) return <p>Belum ada analisis kerusakan yang diisi.</p>
        return (
          <div>
            {boleh && !bundel && !qS.isLoading && (
              <PanelTtd proyekId={d.proyek.id} dokumen="kerusakan" kolom={kolomTtd} setKolom={setUbahan} daftar={qD.data ?? []} />
            )}
            <Judul d={d} judul="REKAPITULASI PENILAIAN KERUSAKAN BANGUNAN" />
            <table className="dok-tabel">
              <thead><tr><th>No</th><th>Ruang</th><th>Tanggal survei</th><th>Tingkat kerusakan</th><th>Klasifikasi</th></tr></thead>
              <tbody>{ada.map(({ m, k }, n) => { const p = tingkatKerusakan(k.komponen); return <tr key={m.id}><td className="dok-tengah">{n + 1}</td><td>{LABEL_KATEGORI[m.kategori]} · {m.nama}</td><td className="dok-tengah">{formatTanggal(k.tanggal_survei)}</td><td className="num">{p2(p)}%</td><td className="dok-tengah">{klasifikasiKerusakan(p)}</td></tr> })}</tbody>
            </table>
            <p className="text-xs">Klasifikasi: ≤30% rusak ringan, &gt;30–45% rusak sedang, &gt;45–65% rusak berat, &gt;65% rusak total.</p>
            {ada.map(({ m, k }) => {
              const p = tingkatKerusakan(k.komponen)
              const idn = k.identitas ?? {}
              const pr = d.proyek
              const grup = kelompokSistem(k.komponen)
              return (
                <div key={m.id} className="dok-halaman-baru">
                  <p className="dok-judul" style={{ textAlign: 'left' }}>FORMULIR PENILAIAN KERUSAKAN BANGUNAN</p>
                  <table className="dok-identitas" aria-label={`Identitas bangunan ${m.nama}`}>
                    <tbody>
                      {([['Nama sekolah', pr.nama_sekolah], ['NPSN', pr.npsn], ['Nama bangunan', `${LABEL_KATEGORI[m.kategori]} · ${m.nama}`], ['NUP (no. urut perolehan)', idn.nup || '-'],
                        ['Alamat', pr.alamat || '-'], ['Kabupaten/Kota', pr.kabupaten || '-'], ['Provinsi', pr.provinsi || '-'], ['Koordinat', idn.koordinat || '-'],
                        ['Luas bangunan', idn.luas ? `${p2(idn.luas)} m²` : '-'], ['Jumlah lantai', idn.jumlah_lantai ? String(idn.jumlah_lantai) : '-'], ['Tanggal survei', formatTanggal(k.tanggal_survei)]] as const)
                        .map(([l, v]) => <tr key={l}><td>{l}</td><td>: {v}</td></tr>)}
                    </tbody>
                  </table>
                  <p><strong>Kondisi eksisting:</strong> {k.kondisi_eksisting || '—'}</p>
                  <table className="dok-tabel dok-tabel-rapat" aria-label={`Penilaian kerusakan ${m.nama}`}>
                    <thead>
                      <tr><th rowSpan={3}>No</th><th rowSpan={3}>Sistem</th><th rowSpan={3}>Komponen</th><th rowSpan={3}>Satuan</th><th rowSpan={3}>Volume seluruh komponen</th>
                        <th colSpan={KELAS_RUSAK.length + 1}>Tahap 2 – hitung volume kerusakan komponen berdasarkan klasifikasi kerusakan</th>
                        <th rowSpan={3}>Tahap 1 – pengamatan visual ada/tidaknya kerusakan dan indikasi dampak terhadap keselamatan</th>
                        <th colSpan={KELAS_RUSAK.length + 1}>Perhitungan tingkat kerusakan komponen</th><th rowSpan={3}>Bobot komponen</th><th rowSpan={3}>Tingkat kerusakan komponen thd massa bangunan</th></tr>
                      <tr>{KELAS_RUSAK.map((x) => <th key={x.label}>{x.label}</th>)}<th rowSpan={2}>Keterangan</th>
                        {KELAS_RUSAK.map((_, j) => <th key={j}>{j + 1}</th>)}<th rowSpan={2}>Total</th></tr>
                      <tr>{KELAS_RUSAK.map((_, j) => <th key={j}>{j + 1}</th>)}{KELAS_RUSAK.map((x) => <th key={x.label}>{fk(x.faktor)}</th>)}</tr>
                    </thead>
                    <tbody>
                      {grup.flatMap((g, gi) => g.komponen.map((c, i) => {
                        const r = rusakKomponen(c)
                        const t2 = adaTahap2(c)
                        return (
                          <tr key={`${g.sistem}${i}`}>
                            {i === 0 && <><td className="dok-tengah" rowSpan={g.komponen.length}>{gi + 1}</td><td rowSpan={g.komponen.length}>{g.sistem}</td></>}
                            <td>{c.nama}</td><td className="dok-tengah">{c.satuan ?? ''}</td><td className="num">{c.volume ? p2(c.volume) : ''}</td>
                            {KELAS_RUSAK.map((x, j) => <td key={x.label} className="num">{c.kelas?.[j] ? p2(c.kelas[j]) : ''}</td>)}
                            <td>{c.keterangan}</td><td>{c.tahap1 ?? ''}</td>
                            {KELAS_RUSAK.map((x, j) => <td key={x.label} className="num">{t2 ? fk(((c.kelas?.[j] ?? 0) / c.volume!) * x.faktor) : ''}</td>)}
                            <td className="num">{p2(r)}%</td><td className="num">{p2(c.bobot)}%</td><td className="num">{p2((c.bobot * r) / 100)}%</td>
                          </tr>
                        )
                      }))}
                      <tr className="dok-total"><td colSpan={5 + KELAS_RUSAK.length * 2 + 4}>Tingkat kerusakan bangunan · {klasifikasiKerusakan(p)}</td><td className="num">{p2(p)}%</td></tr>
                    </tbody>
                  </table>
                  <p className="dok-subjudul">Foto kondisi</p>
                  <FotoRuang0 proyekId={d.proyek.id} menuId={m.id} nama={m.nama} />
                </div>
              )
            })}
            <div className="dok-penutup"><BlokTandaTangan pejabat={d.pejabat} lokasi={d.proyek.kabupaten ?? undefined}
              kolom={keKolomBlok(kolomTtd, qD.data ?? [], perencana)} /></div>
          </div>
        )
      }}
    </Bingkai>
  )
}
