import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { usePenjagaKeluar } from '../../lib/penjaga-keluar'
import { usePanduan } from '../../layout/panduan'
import { useSesi } from '../../auth/useSesi'
import { formatTanggal } from '../../lib/format'
import { useRab } from '../ahsp-rab/api-rab'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import {
  bacaAntreanHarian, bacaGagalHarian, hapusGagalHarian, kirimAntreanHarian, LABEL_CUACA, simpanHarian, usePengawasan,
  type Cuaca, type DataPengawasan, type HarianKirim, type LaporanHarian,
} from './api-pengawasan'
import { JENIS_TENAGA, jumlahMinggu, LABEL_TENAGA, mingguKe, type JenisTenaga } from './progres-core'
import { hariIniIso, num, ringkasProgres, volumeKontrak } from './ringkas'
import { useCco } from '../cco/api-cco'
import { tanggalLokal } from './FotoTanggal'
import { useFoto } from './api-foto'
import { daftarMingguHarian, kelengkapanHarian } from './harian-core'
import { FotoTanggal } from './FotoTanggal'
import { GrupForm } from '../../layout/GrupForm'
import { useMaterialMutasi, type MaterialMutasi } from '../keuangan/api-keuangan'

const CUACA: Cuaca[] = ['cerah', 'berawan', 'hujan', 'hujan_lebat']

/** Jumlah laporan harian yang menunggu sinyal; ikut berubah saat antrean berubah. */
export function useAntreanHarian(): number {
  const [n, setN] = useState(() => bacaAntreanHarian().length)
  useEffect(() => {
    const segar = () => setN(bacaAntreanHarian().length)
    const kirim = () => void kirimAntreanHarian().then(segar)
    window.addEventListener('antrean-harian', segar)
    window.addEventListener('online', kirim)
    kirim()
    return () => {
      window.removeEventListener('antrean-harian', segar)
      window.removeEventListener('online', kirim)
    }
  }, [])
  return n
}

type ModeHarian = 'harian' | 'mingguan'
const kunciMode = (id: string) => `rs-mode-laporan:${id}`
const bacaMode = (id: string): ModeHarian => {
  try { return (localStorage.getItem(kunciMode(id)) ?? localStorage.getItem(`rs-harian-mode-${id}`)) === 'mingguan' ? 'mingguan' : 'harian' } catch { return 'harian' }
}
const LABEL_BAGIAN = { tenaga: 'tenaga', kegiatan: 'kegiatan', cuaca: 'cuaca', foto: 'foto' } as const

/** Laporan harian ala RumpakaSupervisor: saklar Harian/Mingguan; form di kiri, riwayat & kelengkapan di kanan. */
export function HalamanHarian() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const panduan = usePanduan()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qG = usePengawasan(proyekId)
  const qF = useFoto(proyekId)
  const antre = useAntreanHarian()
  const gagal = bacaGagalHarian().filter((g) => g.laporan.proyek_id === proyekId)
  const [, segarGagal] = useState(0)
  const [form, setForm] = useState<{ tanggal: string; salinDari?: string } | null>(null)
  const [pilihTanggal, setPilihTanggal] = useState(hariIniIso())
  const [pesan, setPesan] = useState<string | null>(null)
  const [sp, setSp] = useSearchParams()
  const modeUrl = sp.get('mode')
  const [mode, setModeState] = useState<ModeHarian>(() => (modeUrl === 'mingguan' || modeUrl === 'harian' ? modeUrl : bacaMode(proyekId)))
  const setMode = (m: ModeHarian) => { setModeState(m); try { localStorage.setItem(kunciMode(proyekId), m) } catch { /* abaikan */ } }
  useEffect(() => {
    if (modeUrl !== 'mingguan' && modeUrl !== 'harian') return
    try { localStorage.setItem(kunciMode(proyekId), modeUrl) } catch { /* abaikan */ }
  }, [modeUrl, proyekId])
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'isi_harian') || !!pengguna?.team_leader
  const logistik = useMaterialMutasi(proyekId).data ?? []
  // Tombol + di dock membuka langsung form laporan hari ini
  const isiDariDock = sp.get('isi') === 'hari-ini'
  useEffect(() => {
    if (!isiDariDock || !boleh) return
    setPesan(null)
    setModeState('harian')
    setForm({ tanggal: hariIniIso() })
    setSp({}, { replace: true })
  }, [isiDariDock, boleh, setSp])

  if (qP.isLoading || qG.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat laporan harian" />
  if (!qP.data || !qG.data) return <p className="list-row text-sm" role="alert">Laporan harian tidak bisa dimuat.</p>
  const proyek = qP.data.proyek
  const data = qG.data
  const hariIni = hariIniIso()
  const segarkan = () => qc.invalidateQueries({ queryKey: ['pengawasan', proyekId] })
  const urut = [...data.harian].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const adaHariIni = data.harian.some((h) => h.tanggal === hariIni)
  const fotoPerTanggal = new Map<string, number>()
  for (const f of qF.data ?? []) { const t = tanggalLokal(f.diambil_pada); if (t) fotoPerTanggal.set(t, (fotoPerTanggal.get(t) ?? 0) + 1) }
  const buka = (tanggal: string, salinDari?: string) => { setPesan(null); setModeState('harian'); setForm({ tanggal, salinDari }) }

  const riwayat = (
    <div className="card space-y-2">
      <h2 className="font-semibold">Riwayat harian</h2>
      {urut.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada laporan harian.</p> : (
        <ul className="space-y-2" aria-label="Riwayat laporan harian">
          {urut.map((h) => {
            const orang = data.tenaga.filter((t) => t.laporan_id === h.id).reduce((s, t) => s + t.jumlah, 0)
            const keg = data.kegiatan.filter((k) => k.laporan_id === h.id).length
            const foto = fotoPerTanggal.get(h.tanggal) ?? 0
            const kl = kelengkapanHarian({ tenaga: orang, kegiatan: keg, cuaca: !!(h.cuaca_pagi || h.cuaca_siang || h.cuaca_sore), foto })
            return (
              <li key={h.id} className="list-row space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold mr-auto">{formatTanggal(h.tanggal)}</p>
                  {kl.lengkap ? <span className="badge ok">Lengkap</span> : <span className="badge warn">Belum: {kl.kurang.map((k) => LABEL_BAGIAN[k]).join(', ')}</span>}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {proyek.tanggal_mulai && <>Minggu ke-{mingguKe(proyek.tanggal_mulai, h.tanggal)} · </>}
                  <span className="num">{orang}</span> tenaga · <span className="num">{keg}</span> kegiatan · <span className="num">{foto}</span> foto
                  {h.cuaca_siang && <> · {LABEL_CUACA[h.cuaca_siang]}</>}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {boleh && <button type="button" className="btn btn-sm" onClick={() => buka(h.tanggal)}>Ubah</button>}
                  <Link to={`/proyek/${proyekId}/cetak/harian/${h.tanggal}`} className="btn btn-sm btn-ghost">Cetak</Link>
                  {boleh && !adaHariIni && h.tanggal !== hariIni && <button type="button" className="btn btn-sm btn-ghost" onClick={() => buka(hariIni, h.tanggal)}>Salin ke hari ini</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Laporan harian · {proyek.nama_sekolah}</h1>
        {antre > 0 && <span className="badge warn" role="status">{antre} laporan menunggu sinyal</span>}
        <div className="flex gap-1" role="group" aria-label="Tampilan laporan">
          {(['harian', 'mingguan'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} className={`seg-btn${mode === m ? ' is-active' : ''}`} onClick={() => setMode(m)}>
              {m === 'harian' ? 'Harian' : 'Mingguan'}
            </button>
          ))}
        </div>
        <Link to={`/proyek/${proyekId}/laporan`} className="btn btn-sm btn-ghost">Cetak laporan</Link>
      </div>
      {pesan && <p className="badge ok" role="status">{pesan}</p>}
      {gagal.map((g) => (
        <div key={g.laporan.id} className="list-row flex flex-wrap items-center gap-2 text-sm" role="alert">
          <span className="badge bad">Gagal terkirim</span>
          <span className="mr-auto">Laporan {formatTanggal(g.laporan.tanggal)} dari antrean ditolak: {g.pesan}</span>
          <button type="button" className="btn btn-sm" onClick={() => { hapusGagalHarian(g.laporan.id); segarGagal((n) => n + 1) }}>Buang</button>
        </div>
      ))}

      {mode === 'mingguan' ? <DaftarMinggu proyekId={proyekId} boleh={boleh} /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
          <div className="space-y-3">
            {form ? (
              <FormHarian key={`${form.tanggal}-${form.salinDari ?? ''}`} proyekId={proyekId} tanggal={form.tanggal} salinDari={form.salinDari} data={data} logistik={logistik}
                item={(qR.data?.item ?? []).map((i) => ({ id: i.id, uraian: i.uraian, satuan: i.satuan }))}
                onBatal={() => setForm(null)}
                onSelesai={(hasil) => {
                  setForm(null)
                  setPesan(hasil === 'antre' ? 'Tersimpan di HP. Terkirim otomatis begitu ada sinyal.' : 'Laporan harian tersimpan.')
                  panduan('harian-tersimpan', proyekId)
                  void segarkan()
                }} />
            ) : boleh ? (
              <div className="card space-y-3">
                <button type="button" className="btn btn-primary" onClick={() => buka(hariIni)}>Isi laporan hari ini</button>
                <div className="flex flex-wrap items-end gap-2">
                  <div><label className="label" htmlFor="hr-pilih">Atau pilih tanggal</label>
                    <input id="hr-pilih" type="date" className="input" value={pilihTanggal} onChange={(e) => setPilihTanggal(e.target.value)} /></div>
                  <button type="button" className="btn" disabled={!pilihTanggal} onClick={() => buka(pilihTanggal)}>Buka laporan</button>
                </div>
              </div>
            ) : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Laporan harian diisi Pengawas. Anda bisa melihat dan mencetaknya.</p>}
          </div>
          {riwayat}
        </div>
      )}
    </section>
  )
}

/** Mode Mingguan: daftar minggu kontrak dengan rencana/realisasi kumulatif & deviasi. */
function DaftarMinggu({ proyekId, boleh }: { proyekId: string; boleh: boolean }) {
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qG = usePengawasan(proyekId)
  const qC = useCco(proyekId)
  const p = qP.data?.proyek
  if (!p || !qG.data) return null
  if (!p.tanggal_mulai) return <p className="list-row text-sm" role="status">Isi tanggal mulai proyek supaya daftar minggu bisa dibuat.</p>
  const ring = qR.data?.komponen ? ringkasProgres(qR.data, qG.data, p, hariIniIso(), qC.data ? volumeKontrak(qC.data.cco, qC.data.item) : undefined) : null
  const minggu = daftarMingguHarian({
    mulai: p.tanggal_mulai, nMinggu: jumlahMinggu(p.durasi_hari ?? 120), hariIni: hariIniIso(),
    tanggalLaporan: qG.data.harian.map((h) => h.tanggal), rencana: ring?.rencana ?? [], realisasi: ring?.realisasi ?? [],
  })
  const persen = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('id-ID')}%`)
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-sm" aria-label="Daftar minggu">
        <thead><tr><th className="p-2 text-left">Minggu</th><th className="p-2 text-left">Periode</th><th className="p-2 text-right">Hari terisi</th>
          <th className="p-2 text-right">Rencana</th><th className="p-2 text-right">Realisasi</th><th className="p-2 text-right">Deviasi</th><th className="p-2">Status</th><th className="p-2"><span className="sr-only">Aksi</span></th></tr></thead>
        <tbody>
          {minggu.map((m) => (
            <tr key={m.minggu} style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <td className="p-2">Minggu ke-{m.minggu}</td><td className="p-2">{formatTanggal(m.mulai)} – {formatTanggal(m.selesai)}</td>
              <td className="p-2 num">{m.hari}</td><td className="p-2 num">{persen(m.rencana)}</td><td className="p-2 num">{persen(m.realisasi)}</td>
              <td className="p-2 num">{m.deviasi === null ? '—' : <span className={`badge ${m.deviasi < 0 ? 'warn' : 'ok'}`}>{m.deviasi > 0 ? '+' : ''}{persen(m.deviasi)}</span>}</td>
              <td className="p-2 text-center">{m.status === 'selesai' ? 'Selesai' : m.status === 'berjalan' ? <span className="badge ok">Berjalan</span> : 'Akan datang'}</td>
              <td className="p-2 text-right whitespace-nowrap">
                {(boleh || m.status !== 'akan') && (
                  <Link to={`/proyek/${proyekId}/harian/minggu/${m.minggu}`} className="btn btn-sm" aria-label={`${boleh ? 'Isi' : 'Lihat'} minggu ke-${m.minggu}`}>{boleh ? 'Isi' : 'Lihat'}</Link>
                )}
                {m.status !== 'akan' && <Link to={`/proyek/${proyekId}/cetak/mingguan/${m.minggu}`} className="btn btn-sm btn-ghost">Cetak</Link>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type Baris<T> = T & { kunci: number }
let urutKunci = 0
const kunci = () => ++urutKunci

function awalForm(proyekId: string, tanggal: string, data: DataPengawasan, salinDari?: string): HarianKirim {
  const ada: LaporanHarian | undefined = data.harian.find((h) => h.tanggal === tanggal)
  const sumber = !ada && salinDari ? data.harian.find((h) => h.tanggal === salinDari) : undefined
  if (sumber) {
    // Salin harian: tenaga, cuaca & alat dari tanggal sumber; kegiatan ikut tapi volumenya diisi ulang.
    return {
      id: crypto.randomUUID(), proyek_id: proyekId, tanggal, cuaca_pagi: sumber.cuaca_pagi, cuaca_siang: sumber.cuaca_siang, cuaca_sore: sumber.cuaca_sore,
      catatan: '', kendala: '',
      tenaga: JENIS_TENAGA.map((j) => ({ jenis: j, jumlah: data.tenaga.find((t) => t.laporan_id === sumber.id && t.jenis === j)?.jumlah ?? 0 })),
      alat: data.alat.filter((a) => a.laporan_id === sumber.id).map((a) => ({ nama: a.nama, jumlah: a.jumlah })),
      material: [],
      kegiatan: data.kegiatan.filter((k) => k.laporan_id === sumber.id).map((k) => ({ rab_item_id: k.rab_item_id, volume: '' })),
    }
  }
  if (!ada) {
    return {
      id: crypto.randomUUID(), proyek_id: proyekId, tanggal, cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah',
      catatan: '', kendala: '', tenaga: JENIS_TENAGA.map((j) => ({ jenis: j, jumlah: 0 })), alat: [], material: [], kegiatan: [],
    }
  }
  return {
    id: ada.id, proyek_id: proyekId, tanggal, cuaca_pagi: ada.cuaca_pagi, cuaca_siang: ada.cuaca_siang, cuaca_sore: ada.cuaca_sore,
    catatan: ada.catatan, kendala: ada.kendala,
    tenaga: JENIS_TENAGA.map((j) => ({ jenis: j, jumlah: data.tenaga.find((t) => t.laporan_id === ada.id && t.jenis === j)?.jumlah ?? 0 })),
    alat: data.alat.filter((a) => a.laporan_id === ada.id).map((a) => ({ nama: a.nama, jumlah: a.jumlah })),
    material: data.material.filter((m) => m.laporan_id === ada.id).map((m) => ({ nama: m.nama, satuan: m.satuan, volume: String(num(m.volume)), keterangan: m.keterangan })),
    kegiatan: data.kegiatan.filter((k) => k.laporan_id === ada.id).map((k) => ({ rab_item_id: k.rab_item_id, volume: String(num(k.volume)) })),
  }
}

const angka = (t: string) => {
  const s = t.trim().replace(/\s/g, '').replace(',', '.')
  return /^\d+(\.\d+)?$/.test(s) ? s : null
}

type IsiHarian = {
  f: HarianKirim
  kegiatan: { rab_item_id: string; volume: string }[]
  material: { nama: string; satuan: string; volume: string; keterangan: string }[]
  alat: { nama: string; jumlah: string }[]
}
const kunciDrafHarian = (proyekId: string, tanggal: string) => `rs-draf-harian:${proyekId}:${tanggal}`
function bacaDrafHarian(proyekId: string, tanggal: string): IsiHarian | null {
  try {
    const s = localStorage.getItem(kunciDrafHarian(proyekId, tanggal))
    const d = s ? (JSON.parse(s) as IsiHarian) : null
    return d && d.f && Array.isArray(d.kegiatan) && Array.isArray(d.material) && Array.isArray(d.alat) ? d : null
  } catch { return null }
}
const isiDariLaporan = (x: HarianKirim): IsiHarian => ({
  f: x, kegiatan: x.kegiatan.map((k) => ({ ...k })), material: x.material.map((m) => ({ ...m })),
  alat: x.alat.map((a) => ({ nama: a.nama, jumlah: String(a.jumlah) })),
})

export function FormHarian({ proyekId, tanggal, salinDari, data, item, logistik = [], onBatal, onSelesai }: {
  proyekId: string
  tanggal: string
  salinDari?: string
  data: DataPengawasan
  item: { id: string; uraian: string; satuan: string }[]
  /** Mutasi Logistik proyek; yang masuk di tanggal laporan ditampilkan hanya-baca. */
  logistik?: MaterialMutasi[]
  onBatal: () => void
  onSelesai: (hasil: 'terkirim' | 'antre') => void
}) {
  const awal = useMemo(() => awalForm(proyekId, tanggal, data, salinDari), [proyekId, tanggal, data, salinDari])
  // Laporan dikirim dengan tombol (ada antrean luring). Selama isian berubah dan belum terkirim: muat ulang/tutup tab dijaga,
  // dan draf disimpan di HP supaya tidak hilang bila form ditinggalkan lewat menu aplikasi atau aplikasi ditutup sistem.
  const [draf] = useState(() => bacaDrafHarian(proyekId, tanggal))
  const isiAwal = draf ?? isiDariLaporan(awal)
  const [f, setF] = useState(isiAwal.f)
  const [kegiatan, setKegiatan] = useState<Baris<{ rab_item_id: string; volume: string }>[]>(isiAwal.kegiatan.map((k) => ({ ...k, kunci: kunci() })))
  const [material, setMaterial] = useState<Baris<{ nama: string; satuan: string; volume: string; keterangan: string }>[]>(isiAwal.material.map((m) => ({ ...m, kunci: kunci() })))
  const [alat, setAlat] = useState<Baris<{ nama: string; jumlah: string }>[]>(isiAwal.alat.map((a) => ({ ...a, kunci: kunci() })))
  const [dipulihkan, setDipulihkan] = useState(!!draf)
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const lepas = <T extends { kunci: number }>(xs: T[]) => xs.map(({ kunci: _, ...x }) => x)
  const potret = (x: IsiHarian) => JSON.stringify([x.f, x.kegiatan, x.material, x.alat])
  const [dasar, setDasar] = useState(() => potret(isiDariLaporan(awal)))
  const kini: IsiHarian = { f, kegiatan: lepas(kegiatan), material: lepas(material), alat: lepas(alat) }
  const kotor = potret(kini) !== dasar
  usePenjagaKeluar(!proses && kotor)
  const kiniJson = JSON.stringify(kini)
  useEffect(() => {
    try {
      if (kotor) localStorage.setItem(kunciDrafHarian(proyekId, f.tanggal), kiniJson)
      else localStorage.removeItem(kunciDrafHarian(proyekId, f.tanggal))
    } catch { /* penyimpanan HP penuh/tidak tersedia: tetap dijaga dari tutup tab */ }
  }, [kotor, kiniJson, proyekId, f.tanggal])
  const hapusDraf = () => { try { localStorage.removeItem(kunciDrafHarian(proyekId, f.tanggal)) } catch { /* abaikan */ } }
  function buangDraf() {
    const isi = isiDariLaporan(awal)
    hapusDraf()
    setF(isi.f); setKegiatan(isi.kegiatan.map((k) => ({ ...k, kunci: kunci() })))
    setMaterial(isi.material.map((m) => ({ ...m, kunci: kunci() }))); setAlat(isi.alat.map((a) => ({ ...a, kunci: kunci() })))
    setDipulihkan(false)
  }

  /** Tanggal yang sudah punya laporan lain: muat laporan itu supaya tidak tertimpa form kosong. */
  function gantiTanggal(t: string) {
    const ada = data.harian.find((h) => h.tanggal === t)
    if (!ada || ada.id === f.id) { hapusDraf(); return setF({ ...f, tanggal: t }) }
    hapusDraf()
    const isi = isiDariLaporan(awalForm(proyekId, t, data))
    setF(isi.f); setKegiatan(isi.kegiatan.map((k) => ({ ...k, kunci: kunci() })))
    setMaterial(isi.material.map((m) => ({ ...m, kunci: kunci() }))); setAlat(isi.alat.map((a) => ({ ...a, kunci: kunci() })))
    setDasar(potret(isi))
  }

  async function simpan() {
    setGalat(null)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggal)) return setGalat('Tanggal wajib diisi')
    const kg = kegiatan.filter((k) => k.rab_item_id || k.volume)
    if (kg.some((k) => !k.rab_item_id || angka(k.volume) === null || Number(angka(k.volume)) <= 0)) return setGalat('Setiap kegiatan perlu item pekerjaan dan volume lebih dari 0')
    if (new Set(kg.map((k) => k.rab_item_id)).size !== kg.length) return setGalat('Item pekerjaan yang sama ditulis dua kali; gabungkan volumenya')
    const mt = material.filter((m) => m.nama || m.volume)
    if (mt.some((m) => !m.nama.trim() || !m.satuan.trim() || angka(m.volume) === null || Number(angka(m.volume)) <= 0)) return setGalat('Setiap material perlu nama, satuan, dan volume')
    const al = alat.filter((a) => a.nama || a.jumlah)
    if (al.some((a) => !a.nama.trim() || !/^\d+$/.test(a.jumlah) || Number(a.jumlah) <= 0)) return setGalat('Setiap alat perlu nama dan jumlah')
    setProses(true)
    try {
      const hasil = await simpanHarian({
        ...f,
        kegiatan: kg.map((k) => ({ rab_item_id: k.rab_item_id, volume: angka(k.volume)! })),
        material: mt.map((m) => ({ nama: m.nama.trim(), satuan: m.satuan.trim(), volume: angka(m.volume)!, keterangan: m.keterangan.trim() })),
        alat: al.map((a) => ({ nama: a.nama.trim(), jumlah: Number(a.jumlah) })),
      })
      hapusDraf()
      onSelesai(hasil)
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan laporan')
    } finally {
      setProses(false)
    }
  }

  const ubahTenaga = (j: JenisTenaga, v: string) =>
    setF({ ...f, tenaga: f.tenaga.map((t) => (t.jenis === j ? { ...t, jumlah: Number(v.replace(/\D/g, '')) || 0 } : t)) })

  return (
    <div className="card space-y-4">
      <h2 className="font-semibold">Laporan harian</h2>
      {dipulihkan && (
        <div className="flex flex-wrap items-center gap-2 text-sm" role="status">
          <span className="badge info">Draf yang belum terkirim dipulihkan.</span>
          <button type="button" className="btn btn-sm btn-ghost" onClick={buangDraf}>Buang draf</button>
        </div>
      )}
      <GrupForm judul="Tanggal & cuaca" kegunaan="menentukan hari laporan dan cuaca pagi, siang, sore.">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="hr-tanggal">Tanggal</label>
            <input id="hr-tanggal" type="date" className="input" value={f.tanggal} onChange={(e) => gantiTanggal(e.target.value)} />
          </div>
          {(['cuaca_pagi', 'cuaca_siang', 'cuaca_sore'] as const).map((k) => (
            <div key={k}>
              <label className="label" htmlFor={`hr-${k}`}>Cuaca {k.replace('cuaca_', '')}</label>
              <select id={`hr-${k}`} className="input" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: (e.target.value || null) as Cuaca | null })}>
                {CUACA.map((c) => <option key={c} value={c}>{LABEL_CUACA[c]}</option>)}
              </select>
            </div>
          ))}
        </div>
      </GrupForm>

      <GrupForm judul="Tenaga kerja" kegunaan="mencatat jumlah orang yang bekerja hari ini per jenis tenaga.">
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          {f.tenaga.map((t) => (
            <div key={t.jenis}>
              <label className="label" htmlFor={`hr-t-${t.jenis}`}>{LABEL_TENAGA[t.jenis]}</label>
              <input id={`hr-t-${t.jenis}`} className="input num" inputMode="numeric" value={t.jumlah || ''} placeholder="0"
                onChange={(e) => ubahTenaga(t.jenis, e.target.value)} />
            </div>
          ))}
        </div>
      </GrupForm>

      <GrupForm judul="Kegiatan & volume" kegunaan="mencatat pekerjaan dan volume terpasang hari ini; progres dan kurva S dihitung dari sini.">
        {kegiatan.map((k, i) => (
          <div key={k.kunci} className="grid gap-2 grid-cols-[1fr_8rem_auto] items-end">
            <div>
              <label className="label" htmlFor={`hr-k-${k.kunci}`}>Item pekerjaan</label>
              <select id={`hr-k-${k.kunci}`} className="input" value={k.rab_item_id}
                onChange={(e) => setKegiatan(kegiatan.map((x, j) => (j === i ? { ...x, rab_item_id: e.target.value } : x)))}>
                <option value="">Pilih</option>
                {item.map((it) => <option key={it.id} value={it.id}>{it.uraian} ({it.satuan})</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor={`hr-kv-${k.kunci}`}>Volume</label>
              <input id={`hr-kv-${k.kunci}`} className="input num" inputMode="decimal" value={k.volume}
                onChange={(e) => setKegiatan(kegiatan.map((x, j) => (j === i ? { ...x, volume: e.target.value } : x)))} />
            </div>
            <TombolHapus label="Hapus kegiatan" onClick={() => {
              const nama = item.find((it) => it.id === k.rab_item_id)?.uraian
              if ((k.rab_item_id || k.volume) && !window.confirm(`Hapus kegiatan "${nama ?? 'tanpa nama'}" dari laporan ini?`)) return
              setKegiatan(kegiatan.filter((_, j) => j !== i))
            }} />
          </div>
        ))}
        <button type="button" className="btn btn-sm" onClick={() => setKegiatan([...kegiatan, { rab_item_id: '', volume: '', kunci: kunci() }])}>Tambah kegiatan</button>
      </GrupForm>

      <GrupForm judul="Bahan & alat" kegunaan="melihat bahan masuk dari Logistik (hanya-baca) dan mencatat alat yang dipakai.">
        <h4 className="label">Bahan masuk hari ini (dari Logistik)</h4>
        {(() => {
          const masuk = logistik.filter((m) => m.jenis === 'masuk' && m.tanggal === f.tanggal)
          return masuk.length || material.length ? (
            <ul className="text-sm space-y-1">
              {masuk.map((m) => <li key={m.id}>{m.nama} · <span className="num">{Number(m.volume).toLocaleString('id-ID')}</span> {m.satuan}</li>)}
              {material.map((m) => <li key={m.kunci}>{m.nama} · <span className="num">{m.volume}</span> {m.satuan} <span style={{ color: 'var(--text-secondary)' }}>(dicatat di laporan)</span></li>)}
            </ul>
          ) : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada bahan masuk tanggal ini.</p>
        })()}
        <h4 className="label">Peralatan</h4>
        {alat.map((a, i) => (
          <div key={a.kunci} className="grid gap-2 grid-cols-[1fr_6rem_auto] items-end">
            <div>
              <label className="label" htmlFor={`hr-a-${a.kunci}`}>Nama alat</label>
              <input id={`hr-a-${a.kunci}`} className="input" value={a.nama} onChange={(e) => setAlat(alat.map((x, j) => (j === i ? { ...x, nama: e.target.value } : x)))} />
            </div>
            <div>
              <label className="label" htmlFor={`hr-aj-${a.kunci}`}>Jumlah</label>
              <input id={`hr-aj-${a.kunci}`} className="input num" inputMode="numeric" value={a.jumlah} onChange={(e) => setAlat(alat.map((x, j) => (j === i ? { ...x, jumlah: e.target.value.replace(/\D/g, '') } : x)))} />
            </div>
            <TombolHapus label="Hapus alat" onClick={() => {
              if (a.nama.trim() && !window.confirm(`Hapus alat "${a.nama.trim()}" dari laporan ini?`)) return
              setAlat(alat.filter((_, j) => j !== i))
            }} />
          </div>
        ))}
        <button type="button" className="btn btn-sm" onClick={() => setAlat([...alat, { nama: '', jumlah: '1', kunci: kunci() }])}>Tambah alat</button>
      </GrupForm>

      <GrupForm judul="Catatan" kegunaan="menulis catatan pekerjaan dan kendala hari ini untuk laporan.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="hr-catatan">Catatan pekerjaan</label>
            <textarea id="hr-catatan" className="input" rows={3} value={f.catatan} onChange={(e) => setF({ ...f, catatan: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="hr-kendala">Kendala</label>
            <textarea id="hr-kendala" className="input" rows={3} value={f.kendala} onChange={(e) => setF({ ...f, kendala: e.target.value })} />
          </div>
        </div>
      </GrupForm>
      <FotoTanggal proyekId={proyekId} tanggal={f.tanggal} />
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={() => { hapusDraf(); onBatal() }}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan laporan'}</button>
      </div>
    </div>
  )
}

function TombolHapus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  )
}
