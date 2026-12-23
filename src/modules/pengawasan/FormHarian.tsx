// Formulir laporan harian ala RumpakaSupervisor: tanggal dengan tombol sebelum/berikutnya, kartu 1–3 (tenaga +/−, bahan
// diterima dari Logistik, peralatan), 4 jam kerja & cuaca 4 waktu, 5 instruksi pengawas & rencana besok, tabel realisasi
// volume/persen hari ini per item RAB, dokumentasi foto, lalu Simpan / Simpan & kirim WA.
// Tanggal baru terisi otomatis dari laporan sebelumnya; isian yang belum terkirim disimpan sebagai draf di HP.
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { GrupForm } from '../../layout/GrupForm'
import { formatTanggal, satuanTampil } from '../../lib/format'
import { usePenjagaKeluar } from '../../lib/penjaga-keluar'
import type { MaterialMutasi } from '../keuangan/api-keuangan'
import { hapusHarian, LABEL_CUACA, simpanHarian, type Cuaca, type DataPengawasan, type HarianKirim } from './api-pengawasan'
import { FotoTanggal } from './FotoTanggal'
import {
  barisRealisasi, laporanSebelum, persenDariVolume, saringBaris, teksWaHarian, volumeDariPersen, type ItemHarian, type SaringanHarian,
} from './harian-form-core'
import { JENIS_TENAGA_HARIAN, LABEL_TENAGA_HARIAN, type JenisTenagaHarian } from './progres-core'
import { num } from './ringkas'

const CUACA: Cuaca[] = ['cerah', 'berawan', 'hujan', 'hujan_lebat']
const WAKTU = [['cuaca_pagi', 'Pagi'], ['cuaca_siang', 'Siang'], ['cuaca_sore', 'Sore'], ['cuaca_malam', 'Malam']] as const
type KunciCuaca = (typeof WAKTU)[number][0]
const PRESET: [string, Record<KunciCuaca, Cuaca>][] = [
  ['Cerah seharian', { cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah', cuaca_malam: 'cerah' }],
  ['Hujan siang', { cuaca_pagi: 'cerah', cuaca_siang: 'hujan', cuaca_sore: 'berawan', cuaca_malam: 'cerah' }],
  ['Hujan sore', { cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'hujan', cuaca_malam: 'berawan' }],
]
const CHIP_INSTRUKSI: [string, string][] = [
  ['+ Sesuai shop drawing', 'Lanjutkan pekerjaan sesuai shop drawing & jaga mutu.'],
  ['+ Wajib APD & K3', 'Wajib gunakan APD lengkap & jaga K3 area kerja.'],
  ['+ Cek mutu & kebersihan', 'Material terpasang wajib diperiksa ukuran & kebersihan area.'],
]
const CHIP_BESOK: [string, string][] = [
  ['+ Lanjut target besok', 'Lanjut pekerjaan hari ini sesuai target mingguan.'],
  ['+ Finishing & perapihan', 'Finishing, pengecatan & perapihan area kerja.'],
  ['+ Pemasangan & tes', 'Pemasangan komponen struktur & pengetesan fungsi.'],
]
const JAM_SIANG = '08.00 s/d 16.00'

type Inti = Required<Omit<HarianKirim, 'alat' | 'material' | 'kegiatan'>>
interface Isi {
  f: Inti
  status: 'penuh' | 'sebagian'
  vol: Record<string, string>
  alat: { nama: string; jumlah: string }[]
  material: HarianKirim['material']
}

const tenagaDari = (data: DataPengawasan, laporanId: string | null) =>
  JENIS_TENAGA_HARIAN.map((j) => ({ jenis: j, jumlah: laporanId ? data.tenaga.find((t) => t.laporan_id === laporanId && t.jenis === j)?.jumlah ?? 0 : 0 }))
const alatDari = (data: DataPengawasan, laporanId: string) => data.alat.filter((a) => a.laporan_id === laporanId).map((a) => ({ nama: a.nama, jumlah: String(a.jumlah) }))

/** Isi awal satu tanggal: laporan yang ada, salinan dari tanggal lain, isi otomatis dari laporan sebelumnya, atau kosong. */
function isiTanggal(proyekId: string, tanggal: string, data: DataPengawasan, salinDari?: string): { isi: Isi; otomatis: string | null } {
  const ada = data.harian.find((h) => h.tanggal === tanggal)
  if (ada) {
    return {
      otomatis: null,
      isi: {
        f: {
          id: ada.id, proyek_id: proyekId, tanggal, cuaca_pagi: ada.cuaca_pagi, cuaca_siang: ada.cuaca_siang, cuaca_sore: ada.cuaca_sore,
          cuaca_malam: ada.cuaca_malam ?? null, catatan: ada.catatan, kendala: ada.kendala, jam_kerja_siang: ada.jam_kerja_siang ?? '',
          jam_kerja_malam: ada.jam_kerja_malam ?? '', rencana_besok: ada.rencana_besok ?? '', tenaga: tenagaDari(data, ada.id),
        },
        status: ada.kendala.trim() ? 'sebagian' : 'penuh',
        vol: Object.fromEntries(data.kegiatan.filter((k) => k.laporan_id === ada.id).map((k) => [k.rab_item_id, String(num(k.volume))])),
        alat: alatDari(data, ada.id),
        material: data.material.filter((m) => m.laporan_id === ada.id).map((m) => ({ nama: m.nama, satuan: m.satuan, volume: String(num(m.volume)), keterangan: m.keterangan })),
      },
    }
  }
  const sumber = (salinDari ? data.harian.find((h) => h.tanggal === salinDari) : undefined) ?? laporanSebelum(data.harian, tanggal)
  const f: Inti = {
    id: crypto.randomUUID(), proyek_id: proyekId, tanggal, cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah', cuaca_malam: 'cerah',
    catatan: '', kendala: '', jam_kerja_siang: JAM_SIANG, jam_kerja_malam: '', rencana_besok: '', tenaga: tenagaDari(data, null),
  }
  if (!sumber) return { otomatis: null, isi: { f, status: 'penuh', vol: {}, alat: [], material: [] } }
  return {
    otomatis: sumber.tanggal,
    isi: {
      f: {
        ...f, cuaca_pagi: sumber.cuaca_pagi, cuaca_siang: sumber.cuaca_siang, cuaca_sore: sumber.cuaca_sore, cuaca_malam: sumber.cuaca_malam ?? null,
        jam_kerja_siang: sumber.jam_kerja_siang || JAM_SIANG, jam_kerja_malam: sumber.jam_kerja_malam ?? '', tenaga: tenagaDari(data, sumber.id),
      },
      status: 'penuh', vol: {}, alat: alatDari(data, sumber.id), material: [],
    },
  }
}

const angka = (t: string) => {
  const s = t.trim().replace(/\s/g, '').replace(',', '.')
  return /^\d+(\.\d+)?$/.test(s) ? s : null
}
const kunciDraf = (proyekId: string, tanggal: string) => `rs-draf-harian2:${proyekId}:${tanggal}`
function bacaDraf(proyekId: string, tanggal: string): Isi | null {
  try {
    const s = localStorage.getItem(kunciDraf(proyekId, tanggal))
    const d = s ? (JSON.parse(s) as Isi) : null
    return d && d.f && d.vol && Array.isArray(d.alat) && Array.isArray(d.material) ? d : null
  } catch { return null }
}
const potret = (x: Isi) => JSON.stringify([x.f, x.status, Object.entries(x.vol).filter(([, v]) => v.trim()).sort(), x.alat, x.material])
const desimal = (n: number, d = 3) => (Math.abs(n) < 10 ** -d / 2 ? '0' : n.toLocaleString('id-ID', { maximumFractionDigits: d }))
const tambahKalimat = (lama: string, baru: string) => (lama.trim() ? `${lama.replace(/\s+$/, '')} ${baru}` : baru)
const geserTanggal = (t: string, hari: number) => {
  const [y, m, d] = t.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + hari)).toISOString().slice(0, 10)
}

function Stepper({ id, label, nilai, onUbah }: { id: string; label: string; nilai: number; onUbah: (n: number) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex items-center gap-1">
        <button type="button" className="btn btn-sm" aria-label={`Kurangi ${label}`} onClick={() => onUbah(Math.max(0, nilai - 1))}>−</button>
        <input id={id} className="input num text-center" inputMode="numeric" value={String(nilai)}
          onChange={(e) => onUbah(Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || 0)} />
        <button type="button" className="btn btn-sm" aria-label={`Tambah ${label}`} onClick={() => onUbah(nilai + 1)}>+</button>
      </div>
    </div>
  )
}

function Chip({ teks, onClick }: { teks: string; onClick: () => void }) {
  return <button type="button" className="btn btn-sm btn-ghost" onClick={onClick}>{teks}</button>
}

export type HasilHarian = 'terkirim' | 'antre' | 'dihapus'

export function FormHarian({ proyekId, namaProyek, tanggal, salinDari, data, item, menu, logistik = [], onGantiTanggal, onSelesai }: {
  proyekId: string
  namaProyek: string
  tanggal: string
  salinDari?: string
  data: DataPengawasan
  /** Item RAB dengan volume kontrak (setelah CCO) dan bobot. */
  item: ItemHarian[]
  menu: { id: string; nama: string; urutan: number }[]
  /** Mutasi Logistik proyek; yang masuk di tanggal laporan ditampilkan hanya-baca. */
  logistik?: MaterialMutasi[]
  /** Dipanggil saat tanggal dipindah di dalam formulir. */
  onGantiTanggal?: (tanggal: string) => void
  onSelesai: (hasil: HasilHarian, tanggal: string) => void
}) {
  const mulai = useMemo(() => {
    const draf = salinDari ? null : bacaDraf(proyekId, tanggal)
    const dasar = isiTanggal(proyekId, tanggal, data, salinDari)
    return { isi: draf ?? dasar.isi, otomatis: draf ? null : dasar.otomatis, dasar: potret(dasar.isi), draf: !!draf }
  // Hanya saat form dibuka; perubahan data sesudahnya tidak menimpa isian yang sedang diketik.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [isi, setIsi] = useState<Isi>(mulai.isi)
  const [dasar, setDasar] = useState(mulai.dasar)
  const [otomatis, setOtomatis] = useState<string | null>(mulai.otomatis)
  const [dipulihkan, setDipulihkan] = useState(mulai.draf)
  const [pctKetik, setPctKetik] = useState<Record<string, string>>({})
  const [saring, setSaring] = useState<SaringanHarian>('aktif')
  const [cari, setCari] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const { f, status, vol, alat, material } = isi
  const setF = (u: Partial<Inti>) => setIsi((x) => ({ ...x, f: { ...x.f, ...u } }))
  const setVol = (id: string, v: string) => setIsi((x) => ({ ...x, vol: { ...x.vol, [id]: v } }))
  const setAlat = (a: Isi['alat']) => setIsi((x) => ({ ...x, alat: a }))

  // Draf di HP + jaga tutup tab selama ada isian yang belum terkirim.
  const kotor = potret(isi) !== dasar
  usePenjagaKeluar(!proses && kotor)
  const isiJson = JSON.stringify(isi)
  useEffect(() => {
    try {
      if (kotor) localStorage.setItem(kunciDraf(proyekId, f.tanggal), isiJson)
      else localStorage.removeItem(kunciDraf(proyekId, f.tanggal))
    } catch { /* penyimpanan HP penuh/tidak tersedia: tetap dijaga dari tutup tab */ }
  }, [kotor, isiJson, proyekId, f.tanggal])
  const hapusDraf = (t = f.tanggal) => { try { localStorage.removeItem(kunciDraf(proyekId, t)) } catch { /* abaikan */ } }

  const tersimpan = data.harian.some((h) => h.id === f.id)
  const menuUrut = [...menu].sort((a, b) => a.urutan - b.urutan)
  const rows = useMemo(() => barisRealisasi(item, data.harian, data.kegiatan, f.id, f.tanggal), [item, data.harian, data.kegiatan, f.id, f.tanggal])
  const isiMap = new Map(Object.entries(vol))
  const tampil = saringBaris(rows, saring, cari, isiMap)
  const vNum = (id: string) => Number(angka(vol[id] ?? '') ?? 0)
  const bobotHariIni = (r: (typeof rows)[number]) => (r.volume > 0 ? (r.bobot * vNum(r.id)) / r.volume : 0)
  const bobotKum = (r: (typeof rows)[number]) => (r.volume > 0 ? (r.bobot * (r.sdKemarin + vNum(r.id))) / r.volume : 0)
  const masuk = logistik.filter((m) => m.jenis === 'masuk' && m.tanggal === f.tanggal)
  const sebelum = laporanSebelum(data.harian, f.tanggal)

  /** Pindah tanggal: draf tanggal lama tetap di HP; tanggal baru memuat drafnya, laporannya, atau isi otomatis. */
  function gantiTanggal(t: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return
    const draf = bacaDraf(proyekId, t)
    const b = isiTanggal(proyekId, t, data)
    setIsi(draf ?? b.isi); setDasar(potret(b.isi)); setOtomatis(draf ? null : b.otomatis); setDipulihkan(!!draf)
    setPctKetik({}); setGalat(null)
    onGantiTanggal?.(t)
  }
  function kosongkan() {
    setIsi((x) => ({
      ...x, status: 'penuh', vol: {}, alat: [],
      f: { ...x.f, tenaga: x.f.tenaga.map((t) => ({ ...t, jumlah: 0 })), cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah', cuaca_malam: 'cerah', jam_kerja_siang: JAM_SIANG, jam_kerja_malam: '' },
    }))
    setOtomatis(null)
  }
  function buangDraf() {
    if (!window.confirm(`Buang draf laporan ${formatTanggal(f.tanggal)}? Isian yang belum terkirim hilang dan tidak bisa dikembalikan.`)) return
    const b = isiTanggal(proyekId, f.tanggal, data)
    hapusDraf(); setIsi(b.isi); setDasar(potret(b.isi)); setOtomatis(b.otomatis); setDipulihkan(false)
  }

  async function simpan(wa: boolean) {
    setGalat(null)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggal)) return setGalat('Tanggal wajib diisi')
    if (status === 'sebagian' && !f.kendala.trim()) return setGalat('Tulis alasan hambatan hari ini')
    const salah = Object.entries(vol).filter(([, v]) => v.trim() && angka(v) === null)
    if (salah.length) return setGalat(`Volume ${item.find((i) => i.id === salah[0][0])?.uraian ?? ''} tidak terbaca`)
    const kegiatan = item.flatMap((i) => (vol[i.id]?.trim() && Number(angka(vol[i.id])) > 0 ? [{ rab_item_id: i.id, volume: angka(vol[i.id])! }] : []))
    const al = alat.filter((a) => a.nama || a.jumlah)
    if (al.some((a) => !a.nama.trim() || !/^\d+$/.test(a.jumlah) || Number(a.jumlah) <= 0)) return setGalat('Setiap alat perlu nama dan jumlah')
    // Jendela WhatsApp dibuka langsung saat diklik (Safari iPhone memblokir jendela yang dibuka setelah menunggu).
    const w = wa ? window.open('', '_blank') : null
    setProses(true)
    try {
      const kirim: HarianKirim = {
        ...f, kendala: status === 'sebagian' ? f.kendala.trim() : '', catatan: f.catatan.trim(), rencana_besok: f.rencana_besok.trim(),
        jam_kerja_siang: f.jam_kerja_siang.trim(), jam_kerja_malam: f.jam_kerja_malam.trim(),
        kegiatan, material, alat: al.map((a) => ({ nama: a.nama.trim(), jumlah: Number(a.jumlah) })),
      }
      const hasil = await simpanHarian(kirim)
      hapusDraf()
      if (wa) {
        const teks = teksWaHarian({
          namaProyek, tanggal: f.tanggal,
          cuaca: { pagi: f.cuaca_pagi && LABEL_CUACA[f.cuaca_pagi], siang: f.cuaca_siang && LABEL_CUACA[f.cuaca_siang], sore: f.cuaca_sore && LABEL_CUACA[f.cuaca_sore], malam: f.cuaca_malam && LABEL_CUACA[f.cuaca_malam] },
          tenaga: f.tenaga.map((t) => ({ label: LABEL_TENAGA_HARIAN[t.jenis], jumlah: t.jumlah })),
          pekerjaan: kegiatan.map((k) => { const i = item.find((x) => x.id === k.rab_item_id)!; return { uraian: i.uraian, volume: k.volume, satuan: i.satuan } }),
          alat: kirim.alat, instruksi: kirim.catatan, rencanaBesok: kirim.rencana_besok ?? '', kendala: kirim.kendala,
        })
        const url = `https://wa.me/?text=${encodeURIComponent(teks)}`
        if (w) w.location.href = url
        else window.location.href = url
      }
      onSelesai(hasil, f.tanggal)
    } catch (e) {
      w?.close()
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan laporan')
    } finally {
      setProses(false)
    }
  }
  async function hapus() {
    if (!window.confirm(`Hapus laporan harian ${formatTanggal(f.tanggal)} beserta tenaga, alat, dan volume pekerjaannya? Tidak bisa dikembalikan.`)) return
    setProses(true)
    try { await hapusHarian(f.id); hapusDraf(); onSelesai('dihapus', f.tanggal) }
    catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menghapus laporan') }
    finally { setProses(false) }
  }

  const ubahTenaga = (j: JenisTenagaHarian, n: number) => setF({ tenaga: f.tenaga.map((t) => (t.jenis === j ? { ...t, jumlah: n } : t)) })
  const totalOrang = f.tenaga.reduce((s, t) => s + t.jumlah, 0)

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div>
          <h2 className="font-semibold">Formulir laporan harian</h2>
          <p className="form-ket">Pilih tanggal laporan. Tanggal baru terisi otomatis dari laporan sebelumnya; isian yang belum terkirim tersimpan sebagai draf di HP.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="hr-tanggal">Tanggal laporan</label>
            <div className="flex items-center gap-1">
              <button type="button" className="btn btn-sm btn-icon" aria-label="Tanggal sebelumnya" onClick={() => gantiTanggal(geserTanggal(f.tanggal, -1))}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <input id="hr-tanggal" type="date" className="input" value={f.tanggal} onChange={(e) => gantiTanggal(e.target.value)} />
              <button type="button" className="btn btn-sm btn-icon" aria-label="Tanggal berikutnya" onClick={() => gantiTanggal(geserTanggal(f.tanggal, 1))}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            </div>
          </div>
          {tersimpan ? <span className="badge ok">Laporan tersimpan</span> : <span className="badge">Laporan baru</span>}
        </div>
        {otomatis && (
          <div className="flex flex-wrap items-center gap-2 text-sm" role="status">
            <span className="badge info">Terisi otomatis dari laporan {formatTanggal(otomatis)}. Periksa lagi sebelum menyimpan.</span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={kosongkan}>Kosongkan form</button>
          </div>
        )}
        {dipulihkan && (
          <div className="flex flex-wrap items-center gap-2 text-sm" role="status">
            <span className="badge info">Draf yang belum terkirim dipulihkan.</span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={buangDraf}>Buang draf</button>
          </div>
        )}
      </div>

      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] xl:grid-cols-3 items-start">
        <GrupForm judul="1. Tenaga kerja" kegunaan={`mencatat jumlah orang per keahlian yang bekerja hari ini (total ${totalOrang} orang).`}>
          <div className="grid gap-2 grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-1">
            {f.tenaga.map((t) => <Stepper key={t.jenis} id={`hr-t-${t.jenis}`} label={LABEL_TENAGA_HARIAN[t.jenis]} nilai={t.jumlah} onUbah={(n) => ubahTenaga(t.jenis, n)} />)}
          </div>
        </GrupForm>

        <GrupForm judul="2. Bahan diterima" kegunaan="melihat bahan yang masuk di tanggal ini menurut catatan Logistik (hanya-baca).">
          {masuk.length || material.length ? (
            <ul className="text-sm space-y-1">
              {masuk.map((m) => <li key={m.id} className="list-row">{m.nama} · <span className="num">{Number(m.volume).toLocaleString('id-ID')}</span> {satuanTampil(m.satuan)}{m.nomor_bpb && <> · BPB {m.nomor_bpb}</>}</li>)}
              {material.map((m, i) => <li key={`m${i}`} className="list-row">{m.nama} · <span className="num">{m.volume}</span> {satuanTampil(m.satuan)} <span style={{ color: 'var(--text-secondary)' }}>(dicatat di laporan)</span></li>)}
            </ul>
          ) : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada bahan masuk tanggal ini.</p>}
          <Link to={`/proyek/${proyekId}/logistik`} className="btn btn-sm">Catat bahan masuk di Logistik</Link>
        </GrupForm>

        <GrupForm judul="3. Peralatan digunakan" kegunaan="mencatat alat yang dipakai hari ini.">
          {alat.map((a, i) => (
            <div key={i} className="grid gap-2 grid-cols-[1fr_5rem_auto] items-end">
              <div>
                <label className="label" htmlFor={`hr-a-${i}`}>Nama alat</label>
                <input id={`hr-a-${i}`} className="input" value={a.nama} onChange={(e) => setAlat(alat.map((x, j) => (j === i ? { ...x, nama: e.target.value } : x)))} />
              </div>
              <div>
                <label className="label" htmlFor={`hr-aj-${i}`}>Jumlah alat</label>
                <input id={`hr-aj-${i}`} className="input num" inputMode="numeric" value={a.jumlah} onChange={(e) => setAlat(alat.map((x, j) => (j === i ? { ...x, jumlah: e.target.value.replace(/\D/g, '') } : x)))} />
              </div>
              <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={`Hapus alat ${a.nama || i + 1}`} onClick={() => setAlat(alat.filter((_, j) => j !== i))}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setAlat([...alat, { nama: '', jumlah: '1' }])}>Tambah alat</button>
            {sebelum && data.alat.some((x) => x.laporan_id === sebelum.id) && (
              <button type="button" className="btn btn-sm btn-ghost" aria-label="Isi alat dari laporan sebelumnya" onClick={() => setAlat(alatDari(data, sebelum.id))}>Isi dari kemarin</button>
            )}
          </div>
        </GrupForm>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <GrupForm judul="4. Jam kerja & cuaca" kegunaan="mencatat jam kerja, cuaca pagi–malam, dan apakah hari ini bisa dipakai bekerja penuh.">
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label className="label" htmlFor="hr-jam-siang">Jam kerja siang</label>
              <input id="hr-jam-siang" className="input" maxLength={40} value={f.jam_kerja_siang} onChange={(e) => setF({ jam_kerja_siang: e.target.value })} /></div>
            <div><label className="label" htmlFor="hr-jam-malam">Jam kerja malam</label>
              <input id="hr-jam-malam" className="input" maxLength={40} placeholder="Opsional / lembur" value={f.jam_kerja_malam} onChange={(e) => setF({ jam_kerja_malam: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Pilihan cepat cuaca">
            {PRESET.map(([t, c]) => <button key={t} type="button" className="btn btn-sm" onClick={() => setF(c)}>{t}</button>)}
          </div>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
            {WAKTU.map(([k, l]) => (
              <div key={k}>
                <label className="label" htmlFor={`hr-${k}`}>Cuaca {l.toLowerCase()}</label>
                <select id={`hr-${k}`} className="input" value={f[k] ?? ''} onChange={(e) => setF({ [k]: (e.target.value || null) as Cuaca | null })}>
                  <option value="">—</option>
                  {CUACA.map((c) => <option key={c} value={c}>{LABEL_CUACA[c]}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="hr-status">Status hari kerja</label>
            <select id="hr-status" className="input" value={status} onChange={(e) => setIsi((x) => ({ ...x, status: e.target.value as Isi['status'] }))}>
              <option value="penuh">Hari sepenuhnya dapat dipergunakan untuk bekerja</option>
              <option value="sebagian">Hari sebagian tidak dapat dipergunakan (ada hambatan)</option>
            </select>
          </div>
          {status === 'sebagian' && (
            <div><label className="label" htmlFor="hr-kendala">Alasan hambatan</label>
              <input id="hr-kendala" className="input" placeholder="Misal: hujan lebat pukul 14.00–16.00" value={f.kendala} onChange={(e) => setF({ kendala: e.target.value })} /></div>
          )}
        </GrupForm>

        <GrupForm judul="5. Instruksi pengawas & catatan lapangan" kegunaan="menulis instruksi konsultan pengawas/direksi dan rencana kerja besok untuk laporan.">
          <div>
            <label className="label" htmlFor="hr-catatan">Instruksi pengawas / direksi</label>
            <textarea id="hr-catatan" className="input" rows={3} value={f.catatan} onChange={(e) => setF({ catatan: e.target.value })}
              placeholder="Contoh: pastikan pemasangan sesuai shop drawing dan gunakan APD lengkap." />
            <div className="flex flex-wrap gap-1 mt-1">{CHIP_INSTRUKSI.map(([t, k]) => <Chip key={t} teks={t} onClick={() => setF({ catatan: tambahKalimat(f.catatan, k) })} />)}</div>
          </div>
          <div>
            <label className="label" htmlFor="hr-besok">Rencana kerja besok</label>
            <input id="hr-besok" className="input" maxLength={1000} value={f.rencana_besok} onChange={(e) => setF({ rencana_besok: e.target.value })}
              placeholder="Contoh: lanjut pemasangan rangka dan pengecatan dasar" />
            <div className="flex flex-wrap gap-1 mt-1">{CHIP_BESOK.map(([t, k]) => <Chip key={t} teks={t} onClick={() => setF({ rencana_besok: tambahKalimat(f.rencana_besok, k) })} />)}</div>
          </div>
        </GrupForm>
      </div>

      <GrupForm judul="Realisasi volume pekerjaan hari ini" kegunaan="mengisi volume terpasang hari ini per item RAB (atau persen dari volume kontrak); progres dan kurva S dihitung dari sini.">
        <div className="flex flex-wrap items-end gap-2">
          <div className="grow min-w-[12rem]">
            <label className="label" htmlFor="hr-cari">Cari item pekerjaan</label>
            <input id="hr-cari" className="input" type="search" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Saring item">
            {([['aktif', 'Aktif & belum 100%'], ['diisi', 'Diisi hari ini'], ['semua', 'Semua (termasuk 100%)']] as const).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={saring === k} className={`seg-btn${saring === k ? ' is-active' : ''}`} onClick={() => setSaring(k)}>{t}</button>
            ))}
          </div>
        </div>
        <p className="form-ket">Item 100% disembunyikan pada saringan Aktif. Tombol Sisa mengisi volume yang tersisa sampai 100%; volume dan persen saling mengisi.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label="Realisasi volume pekerjaan hari ini" style={{ minWidth: 860 }}>
            <thead>
              <tr style={{ background: 'var(--bg-table-head)' }}>
                <th scope="col" className="p-2 text-left">Uraian item pekerjaan</th>
                <th scope="col" className="p-2">Sat</th>
                <th scope="col" className="p-2 text-right">Vol. kontrak</th>
                <th scope="col" className="p-2 text-right">Bobot (%)</th>
                <th scope="col" className="p-2 text-right">Sisa vol.</th>
                <th scope="col" className="p-2 text-right">Vol. hari ini</th>
                <th scope="col" className="p-2 text-right">% hari ini</th>
                <th scope="col" className="p-2 text-right">Bobot hari ini</th>
                <th scope="col" className="p-2 text-right">Bobot kumulatif</th>
              </tr>
            </thead>
            <tbody>
              {menuUrut.map((m) => {
                const isi = tampil.filter((r) => r.menu_id === m.id)
                if (!isi.length) return null
                return (
                  <Fragment key={m.id}>
                    <tr className="baris-menu"><th scope="rowgroup" colSpan={9} className="p-2 text-left font-semibold">{m.nama}</th></tr>
                    {isi.map((r) => {
                      const v = vNum(r.id)
                      const lebih = v > r.sisa + 1e-9
                      return (
                        <tr key={r.id} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                          <td className="p-2">{r.uraian}{r.selesai && <> <span className="badge ok">100%</span></>}</td>
                          <td className="p-2 text-center">{satuanTampil(r.satuan)}</td>
                          <td className="p-2 num">{desimal(r.volume)}</td>
                          <td className="p-2 num">{desimal(r.bobot)}</td>
                          <td className="p-2 num">
                            {desimal(r.sisa)}
                            {r.sisa > 0 && <button type="button" className="btn btn-sm btn-ghost ml-1" aria-label={`Isi sisa ${r.uraian}`}
                              onClick={() => { setVol(r.id, String(r.sisa)); setPctKetik(({ [r.id]: _, ...p }) => p) }}>Sisa</button>}
                          </td>
                          <td className="p-1">
                            <input className="input num" inputMode="decimal" aria-label={`Volume ${r.uraian}`} value={vol[r.id] ?? ''} style={{ minWidth: 80 }}
                              onChange={(e) => { setVol(r.id, e.target.value.replace(/[^\d.,]/g, '')); setPctKetik(({ [r.id]: _, ...p }) => p) }} />
                            {lebih && <span className="badge warn">Melebihi sisa {desimal(r.sisa)}</span>}
                          </td>
                          <td className="p-1">
                            <input className="input num" inputMode="decimal" aria-label={`Persen ${r.uraian}`} style={{ minWidth: 64 }}
                              value={pctKetik[r.id] ?? persenDariVolume(vol[r.id] ?? '', r.volume)}
                              onChange={(e) => { const p = e.target.value.replace(/[^\d.,]/g, ''); setPctKetik((x) => ({ ...x, [r.id]: p })); setVol(r.id, volumeDariPersen(p, r.volume)) }}
                              onBlur={() => setPctKetik(({ [r.id]: _, ...p }) => p)} />
                          </td>
                          <td className="p-2 num">{desimal(bobotHariIni(r))}</td>
                          <td className="p-2 num">{desimal(bobotKum(r))}</td>
                        </tr>
                      )
                    })}
                  </Fragment>
                )
              })}
              {tampil.length === 0 && <tr><td colSpan={9} className="p-3 text-sm" style={{ color: 'var(--text-secondary)' }}>{item.length ? 'Tidak ada item yang cocok dengan saringan.' : 'RAB belum berisi item.'}</td></tr>}
            </tbody>
            <tfoot>
              <tr style={{ background: 'var(--bg-table-group)' }}>
                <th scope="row" colSpan={3} className="p-2 text-left">Total</th>
                <td className="p-2 num font-semibold">{desimal(rows.reduce((s, r) => s + r.bobot, 0))}</td>
                <td colSpan={3} />
                <td className="p-2 num font-semibold">{desimal(rows.reduce((s, r) => s + bobotHariIni(r), 0))}</td>
                <td className="p-2 num font-semibold">{desimal(rows.reduce((s, r) => s + bobotKum(r), 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </GrupForm>

      <GrupForm judul="Dokumentasi foto" kegunaan="melihat foto yang diambil di tanggal ini; foto dicetak di lembar dokumentasi laporan.">
        <FotoTanggal proyekId={proyekId} tanggal={f.tanggal} />
      </GrupForm>

      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="bar-simpan justify-end">
        {tersimpan && <button type="button" className="btn btn-ghost btn-danger mr-auto" disabled={proses} onClick={() => void hapus()}>Hapus laporan</button>}
        <button type="button" className="btn" disabled={proses} onClick={() => void simpan(true)}>Simpan & kirim WA</button>
        <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void simpan(false)}>{proses ? 'Menyimpan…' : 'Simpan laporan'}</button>
      </div>
    </div>
  )
}
