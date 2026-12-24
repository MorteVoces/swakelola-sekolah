// Membaca template Excel pustaka & RAB dari baris mentah (murni, tanpa ExcelJS). Galat dilaporkan per baris Excel.
import type { JenisSumberDaya, KategoriMenu } from '../../lib/db-types'
import { keRupiah, parseDes, type Des } from './desimal'
import { bacaPersenTkdn } from './tkdn-core'

export type JenisTemplate = 'SUMBER_DAYA' | 'AHSP' | 'RAB'

export const KOLOM_TEMPLATE = {
  SUMBER_DAYA: ['Kode', 'Uraian', 'Jenis', 'Kategori', 'Satuan', 'Harga Dasar (Rp)', 'TKDN (%)'],
  AHSP: ['Kode Analisa', 'Uraian', 'Satuan', 'Kode Harga Dasar', 'Koefisien', 'O&P (%)'],
  RAB: ['Kategori', 'Bangunan', 'Jumlah Bangunan', 'Satuan Bangunan', 'Judul', 'Sub Judul', 'Kode Analisa', 'Uraian Pekerjaan', 'Satuan', 'Volume', 'Harga Satuan (Rp)'],
} as const satisfies Record<JenisTemplate, readonly string[]>

/** Nama lembar isian = nama lembar yang sama di ekspor RAB, jadi hasil ekspor pun bisa diimpor lagi. */
export const NAMA_LEMBAR: Record<JenisTemplate, string> = { SUMBER_DAYA: 'Harga Dasar', AHSP: 'Daftar Analisa', RAB: 'RAB' }

/** Nama kolom di template versi lama; file lama tetap terbaca. */
const ALIAS: Record<JenisTemplate, Record<string, readonly string[]>> = {
  SUMBER_DAYA: { 'Harga Dasar (Rp)': ['Harga', 'Harga Dasar'], 'TKDN (%)': ['TKDN'] },
  AHSP: { 'Kode Analisa': ['Kode AHSP'], 'Kode Harga Dasar': ['Kode Sumber Daya'], 'O&P (%)': ['Overhead (%)'] },
  RAB: { Bangunan: ['Ruang', 'Menu'], 'Jumlah Bangunan': ['Jumlah Ruang', 'Jumlah Menu'], 'Satuan Bangunan': ['Satuan Ruang', 'Satuan Menu'], 'Kode Analisa': ['Kode AHSP'], 'Uraian Pekerjaan': ['Uraian'], 'Harga Satuan (Rp)': ['Harga Satuan', 'Harga Lumpsum'] },
}
const OPSIONAL: Record<JenisTemplate, readonly string[]> = { SUMBER_DAYA: ['Kategori', 'TKDN (%)'], AHSP: ['O&P (%)'], RAB: ['Judul', 'Sub Judul'] }

export interface Galat {
  baris: number
  pesan: string
}
export interface Hasil<T> {
  data: T
  galat: Galat[]
}

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const teks = (v: unknown) => String(v ?? '').trim()
const kosong = (r: readonly unknown[]) => r.every((v) => teks(v) === '')

const JENIS: Record<string, JenisSumberDaya> = {
  bahan: 'bahan', material: 'bahan',
  upah: 'upah', tenaga: 'upah', 'tenaga kerja': 'upah',
  alat: 'alat', peralatan: 'alat',
}
const KATEGORI: Record<string, KategoriMenu> = {
  persiapan: 'persiapan',
  management: 'management', manajemen: 'management',
  sanitasi: 'sanitasi',
  'bangunan baru': 'bangun_baru', 'bangun baru': 'bangun_baru', bangun_baru: 'bangun_baru',
  rehab: 'rehabilitasi', rehabilitasi: 'rehabilitasi',
  mebeler: 'perabot', mebel: 'perabot', perabot: 'perabot',
}

/** Petakan judul kolom → indeks; galat baris 1 untuk kolom wajib yang hilang. */
function petaKolom(rows: readonly (readonly unknown[])[], jenis: JenisTemplate): { idx: Record<string, number>; galat: Galat[] } {
  const kepala = (rows[0] ?? []).map(norm)
  const idx: Record<string, number> = {}
  const galat: Galat[] = []
  for (const k of KOLOM_TEMPLATE[jenis]) {
    const i = [k, ...(ALIAS[jenis][k] ?? [])].map((n) => kepala.indexOf(norm(n))).find((x) => x >= 0) ?? -1
    if (i >= 0) idx[k] = i
    else if (!OPSIONAL[jenis].includes(k)) galat.push({ baris: 1, pesan: `Kolom '${k}' tidak ditemukan` })
  }
  if (!galat.length && barisIsi(rows).next().done) galat.push({ baris: 2, pesan: `Belum ada isian di bawah judul kolom. Isi dulu lembar ${NAMA_LEMBAR[jenis]}, lalu pilih ulang filenya` })
  return { idx, galat }
}

/** Baris pertama lembar ini judul kolom template `jenis` (versi baru atau lama)? */
export const kepalaCocok = (rows: readonly (readonly unknown[])[], jenis: JenisTemplate) => !petaKolom(rows, jenis).galat.some((g) => g.baris === 1)

function* barisIsi(rows: readonly (readonly unknown[])[]) {
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] ?? []
    if (!kosong(r)) yield { r, no: i + 1 }
  }
}

export interface SumberDayaImpor {
  kode: string
  nama: string
  jenis: JenisSumberDaya
  satuan: string
  harga: bigint
  /** Kelompok tampilan Material dan Upah (opsional; kolom "Kategori" di template). */
  kategori?: string
  /** TKDN (%) 0 sampai 100; tidak dikirim = nilai lama dipertahankan. */
  tkdn_persen?: string
}

export function parseSumberDaya(rows: readonly (readonly unknown[])[]): Hasil<SumberDayaImpor[]> {
  const { idx, galat } = petaKolom(rows, 'SUMBER_DAYA')
  if (galat.length) return { data: [], galat }
  const data: SumberDayaImpor[] = []
  const lihat = new Set<string>()
  for (const { r, no } of barisIsi(rows)) {
    const kode = teks(r[idx.Kode])
    const jenisTeks = teks(r[idx.Jenis])
    const jenis = JENIS[norm(jenisTeks)]
    const hargaMentah = r[idx['Harga Dasar (Rp)']]
    const harga = parseDes(typeof hargaMentah === 'number' ? hargaMentah : teks(hargaMentah))
    const g0 = galat.length
    if (!kode) galat.push({ baris: no, pesan: 'Kode wajib diisi' })
    else if (lihat.has(kode)) galat.push({ baris: no, pesan: `Kode ${kode} ganda` })
    if (!teks(r[idx.Uraian])) galat.push({ baris: no, pesan: 'Uraian wajib diisi' })
    if (!jenis) galat.push({ baris: no, pesan: `Jenis '${jenisTeks}' tidak dikenal (Upah, Material, Alat)` })
    if (!teks(r[idx.Satuan])) galat.push({ baris: no, pesan: 'Satuan wajib diisi' })
    if (harga === null || harga < 0n) galat.push({ baris: no, pesan: `Harga '${teks(hargaMentah)}' tidak terbaca` })
    const tkdn = idx['TKDN (%)'] === undefined ? null : bacaPersenTkdn(teks(r[idx['TKDN (%)']]).replace('.', ','))
    if (tkdn === undefined) galat.push({ baris: no, pesan: `TKDN '${teks(r[idx['TKDN (%)']])}' harus angka 0 sampai 100` })
    if (kode) lihat.add(kode)
    if (galat.length === g0) {
      const kategori = idx.Kategori !== undefined ? teks(r[idx.Kategori]).slice(0, 80) : ''
      data.push({ kode, nama: teks(r[idx.Uraian]), jenis: jenis!, satuan: teks(r[idx.Satuan]), harga: keRupiah(harga!), ...(kategori ? { kategori } : {}), ...(tkdn ? { tkdn_persen: tkdn } : {}) })
    }
  }
  return { data, galat }
}

export interface AhspImpor {
  kode: string
  uraian: string
  satuan: string
  /** Overhead + profit (%), 0–10; kosong = nilai lama dipertahankan */
  overhead_persen?: number
  komponen: { kode_sumber_daya: string; koefisien: Des }[]
}

export function parseAhsp(rows: readonly (readonly unknown[])[], kodeSumberDaya: Set<string>): Hasil<AhspImpor[]> {
  const { idx, galat } = petaKolom(rows, 'AHSP')
  if (galat.length) return { data: [], galat }
  const peta = new Map<string, AhspImpor>()
  for (const { r, no } of barisIsi(rows)) {
    const kode = teks(r[idx['Kode Analisa']])
    const kodeSd = teks(r[idx['Kode Harga Dasar']])
    const koefMentah = r[idx.Koefisien]
    const koef = parseDes(typeof koefMentah === 'number' ? koefMentah : teks(koefMentah))
    if (!kode) {
      galat.push({ baris: no, pesan: 'Kode Analisa wajib diisi' })
      continue
    }
    let a = peta.get(kode)
    if (!a) {
      a = { kode, uraian: teks(r[idx.Uraian]), satuan: teks(r[idx.Satuan]), komponen: [] }
      if (!a.uraian) galat.push({ baris: no, pesan: `Uraian analisa ${kode} wajib diisi di baris pertamanya` })
      const op = idx['O&P (%)'] === undefined ? '' : teks(r[idx['O&P (%)']]).replace(/\s*%$/, '').replace(',', '.')
      if (op) {
        if (/^\d+(\.\d{1,2})?$/.test(op) && Number(op) <= 10) a.overhead_persen = Number(op)
        else galat.push({ baris: no, pesan: `O&P '${op}' harus angka 0 sampai 10` })
      }
      peta.set(kode, a)
    }
    const g0 = galat.length
    if (koef === null || koef <= 0n) galat.push({ baris: no, pesan: `Koefisien '${teks(koefMentah)}' harus angka lebih dari 0` })
    if (!kodeSumberDaya.has(kodeSd)) galat.push({ baris: no, pesan: `Kode harga dasar ${kodeSd || '(kosong)'} tidak ada di web` })
    else if (a.komponen.some((k) => k.kode_sumber_daya === kodeSd)) galat.push({ baris: no, pesan: `Kode harga dasar ${kodeSd} ganda di analisa ${kode}` })
    if (galat.length === g0) a.komponen.push({ kode_sumber_daya: kodeSd, koefisien: koef! })
  }
  return { data: [...peta.values()], galat }
}

export interface RabImpor {
  menu: { kategori: KategoriMenu; nama: string; jumlah: number; satuan: string }[]
  /** `kelompok` = jenjang RAB "Judul › Sub judul" (kosong = ditebak dari uraian). */
  item: { menuIndex: number; kelompok: string; kode_ahsp: string | null; uraian: string; satuan: string; volume: Des; harga_manual: bigint | null }[]
}

export function parseRab(rows: readonly (readonly unknown[])[], kodeAhsp: Set<string>): Hasil<RabImpor> {
  const { idx, galat } = petaKolom(rows, 'RAB')
  const data: RabImpor = { menu: [], item: [] }
  if (galat.length) return { data, galat }
  const indeksMenu = new Map<string, number>()
  for (const { r, no } of barisIsi(rows)) {
    const g0 = galat.length
    const katTeks = teks(r[idx.Kategori])
    const kategori = KATEGORI[norm(katTeks)]
    const namaMenu = teks(r[idx.Bangunan])
    const kode = teks(r[idx['Kode Analisa']])
    const uraian = teks(r[idx['Uraian Pekerjaan']])
    const judul = idx.Judul === undefined ? '' : teks(r[idx.Judul]).replace(/›/g, '-')
    const subJudul = idx['Sub Judul'] === undefined ? '' : teks(r[idx['Sub Judul']]).replace(/›/g, '-')
    const hargaMentah = r[idx['Harga Satuan (Rp)']]
    const adaHarga = teks(hargaMentah) !== ''
    const harga = adaHarga ? parseDes(typeof hargaMentah === 'number' ? hargaMentah : teks(hargaMentah)) : null
    const volMentah = r[idx.Volume]
    const volume = parseDes(typeof volMentah === 'number' ? volMentah : teks(volMentah))
    const jumlahMenu = Number(teks(r[idx['Jumlah Bangunan']]) || 1)

    if (!kategori) galat.push({ baris: no, pesan: `Kategori '${katTeks}' tidak dikenal (Rehabilitasi, Bangunan baru, Sanitasi, Management, Mebeler)` })
    if (!namaMenu) galat.push({ baris: no, pesan: 'Bangunan wajib diisi' })
    if (kode && adaHarga) galat.push({ baris: no, pesan: 'Isi Kode Analisa atau Harga Satuan, tidak keduanya' })
    else if (kode && !kodeAhsp.has(kode)) galat.push({ baris: no, pesan: `Kode analisa ${kode} tidak ada di web` })
    else if (adaHarga && (harga === null || harga < 0n)) galat.push({ baris: no, pesan: `Harga satuan '${teks(hargaMentah)}' tidak terbaca` })
    if (volume === null || volume < 0n) galat.push({ baris: no, pesan: `Volume '${teks(volMentah)}' tidak terbaca` })
    if (!uraian) galat.push({ baris: no, pesan: 'Uraian pekerjaan wajib diisi' })
    if (subJudul && !judul) galat.push({ baris: no, pesan: 'Sub Judul diisi tapi Judul kosong' })
    if (!Number.isInteger(jumlahMenu) || jumlahMenu < 1) galat.push({ baris: no, pesan: 'Jumlah Bangunan harus bilangan bulat ≥ 1' })
    if (galat.length !== g0) continue

    const kunci = `${kategori}|${namaMenu}`
    const satuanMenu = teks(r[idx['Satuan Bangunan']]) || 'Ruang'
    let mi = indeksMenu.get(kunci)
    if (mi === undefined) {
      mi = data.menu.length
      indeksMenu.set(kunci, mi)
      data.menu.push({ kategori: kategori!, nama: namaMenu, jumlah: jumlahMenu, satuan: satuanMenu })
    } else if (data.menu[mi].jumlah !== jumlahMenu || data.menu[mi].satuan !== satuanMenu) {
      galat.push({ baris: no, pesan: 'Jumlah/Satuan Bangunan berbeda dengan baris sebelumnya untuk bangunan ini' })
      continue
    }
    data.item.push({
      menuIndex: mi,
      kelompok: [judul, subJudul].filter(Boolean).join(' › ').slice(0, 250),
      kode_ahsp: kode || null,
      uraian,
      satuan: teks(r[idx.Satuan]),
      volume: volume!,
      // Tanpa kode dan harga: analisanya dipilih nanti di tabel RAB
      harga_manual: harga !== null ? keRupiah(harga) : kode ? null : 0n,
    })
  }
  return { data, galat }
}
