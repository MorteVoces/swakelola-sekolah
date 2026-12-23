// Material dan Upah: kategori, kode usulan, dan pemeriksaan kerapian (nama mirip, belum berkategori, belum berharga). Murni.
import type { JenisSumberDaya, SumberDaya } from '../../lib/db-types'
import { samaSatuan } from './satuan-core'

export const LABEL_JENIS_SD: Record<JenisSumberDaya, string> = { upah: 'Upah', bahan: 'Material', alat: 'Alat' }
const KATEGORI_BAWAAN: Record<JenisSumberDaya, string> = { upah: 'Upah tenaga kerja', bahan: 'Material lain-lain', alat: 'Sewa alat' }
const URUT_JENIS: Record<JenisSumberDaya, number> = { upah: 0, bahan: 1, alat: 2 }
const AWALAN: Record<JenisSumberDaya, string> = { upah: 'L', bahan: 'M', alat: 'E' }

/** Kategori material siap pakai dan kata kunci penebaknya. Urutan penting: yang di atas menang (mis. "Cat besi" = cat). */
const ATURAN_KATEGORI: [string, RegExp][] = [
  ['Perabot', /\b(meja|kursi|lemari|rak|bangku|papan tulis|whiteboard)\b/i],
  ['Listrik', /\b(kabel|conduit|konduit|lampu|saklar|stop ?kontak|mcb|fitting|lasdop|t ?dus|isolasi|klem|panel listrik)\b/i],
  ['Cat dan pelapis', /\b(cat|plamir|plamur|meni|thinner|tiner|waterproof\w*|politur|pelitur|vernis|dempul|amplas|ampelas)\b/i],
  ['Pipa dan sanitasi', /\b(pipa|pvc|kloset|closet|wastafel|kran|keran|floor drain|urinoir|urinal|septic|bak mandi|elbow|knee|sanitasi)\b/i],
  ['Atap dan talang', /\b(genteng|genting|atap|spandek|talang|nok|bubungan|lisplang)\b/i],
  ['Lantai dan keramik', /\b(keramik|ubin|granit|marmer|homogeneous|nat|vinyl)\b/i],
  ['Plafon', /\b(gypsum|gipsum|grc|plafon|plafond|kalsiboard)\b/i],
  ['Aluminium dan kaca', /\b(alumini?um|alumunium|kaca|sealant)\b/i],
  ['Kunci dan engsel', /\b(kunci|engsel|grendel|handle|hak angin|tarikan)\b/i],
  ['Paku, baut, dan kawat', /\b(paku|sekrup|skrup|fischer|fisher|baut|mur|dynabolt|angkur|kawat)\b/i],
  ['Besi dan baja', /\b(besi|baja|hollow|wire ?mesh|tulangan)\b/i],
  ['Kayu dan bekisting', /\b(kayu|dolken|plywood|triplek|tripleks|multipleks?|papan|balok|kaso|kasau|reng|bekisting|bambu)\b/i],
  ['Bata dan batako', /\b(bata|batako|hebel|roster|paving|conblock)\b/i],
  ['Semen dan agregat', /\b(semen|pasir|kerikil|split|koral|batu|kapur|sirtu|mortar|beton|tanah urug|air)\b/i],
]
export const KATEGORI_MATERIAL: readonly string[] = [...ATURAN_KATEGORI.map(([n]) => n).sort((a, b) => a.localeCompare(b, 'id')), KATEGORI_BAWAAN.bahan]

/** Kategori yang ditebak dari nama; null bila bukan material atau tidak dikenali. */
export const tebakKategori = (s: Pick<SumberDaya, 'jenis' | 'nama'>): string | null =>
  s.jenis === 'bahan' ? ATURAN_KATEGORI.find(([, pola]) => pola.test(s.nama))?.[0] ?? null : null

/** Kategori yang ditampilkan: isian sendiri, lalu tebakan dari nama material, lalu bawaan per jenis. */
export const kategoriTampil = (s: Pick<SumberDaya, 'jenis' | 'kategori' | 'nama'>) => s.kategori?.trim() || tebakKategori(s) || KATEGORI_BAWAAN[s.jenis]

/** Pilihan kategori untuk satu jenis: daftar siap pakai ditambah kategori yang sudah dipakai kantor. */
export function pilihanKategori(jenis: JenisSumberDaya, daftar: Pick<SumberDaya, 'jenis' | 'kategori' | 'nama'>[]): string[] {
  const dipakai = daftar.filter((s) => s.jenis === jenis).map(kategoriTampil)
  const bawaan = KATEGORI_BAWAAN[jenis]
  const isi = new Set([...(jenis === 'bahan' ? KATEGORI_MATERIAL : []), ...dipakai])
  isi.delete(bawaan)
  return [...[...isi].sort((a, b) => a.localeCompare(b, 'id')), bawaan]
}

export interface GrupSd<S> { kategori: string; jenis: JenisSumberDaya; isi: S[] }

/** Kelompok per kategori: upah dulu, lalu material, lalu alat; kategori dalam jenis urut abjad; isi urut kode. */
export function kelompokkanSd<S extends Pick<SumberDaya, 'jenis' | 'kategori' | 'kode' | 'nama'>>(daftar: S[]): GrupSd<S>[] {
  const per = new Map<string, GrupSd<S>>()
  for (const s of daftar) {
    const kategori = kategoriTampil(s)
    const kunci = `${s.jenis}|${kategori}`
    const g = per.get(kunci) ?? { kategori, jenis: s.jenis, isi: [] }
    g.isi.push(s)
    per.set(kunci, g)
  }
  return [...per.values()]
    .map((g) => ({ ...g, isi: [...g.isi].sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true })) }))
    .sort((a, b) => URUT_JENIS[a.jenis] - URUT_JENIS[b.jenis] || a.kategori.localeCompare(b.kategori, 'id'))
}

/** Kode berikutnya per jenis: L.xx (upah), M.xx (material), E.xx (alat), dua digit minimal. */
export function kodeSdBerikut(jenis: JenisSumberDaya, kodeAda: string[]): string {
  const awal = AWALAN[jenis]
  const pola = new RegExp(`^${awal}\\.(\\d+)$`, 'i')
  const n = Math.max(0, ...kodeAda.map((k) => Number(pola.exec(k.trim())?.[1] ?? 0))) + 1
  return `${awal}.${String(n).padStart(2, '0')}`
}

// ---------- Kerapian nama ----------
export const CONTOH_NAMA = 'Pipa PVC 3 inci'

/** Spasi dirapikan dan huruf pertama dibesarkan; ejaan lainnya tetap seperti yang diketik. */
export function rapikanNama(nama: string): string {
  const t = nama.trim().replace(/\s+/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const pecahKata = (nama: string) => nama.toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)(?=[a-z])/g, '$1 ').replace(/([a-z])(?=\d)/g, '$1 ')
  .split(/[^a-z0-9./]+/).map((k) => k.replace(/^[./]+|[./]+$/g, '')).filter(Boolean)
interface Kata { kata: string[]; rapat: string }
const cacheKata = new Map<string, Kata>()
/**
 * Kata penyusun nama; "20mm" = "20 mm", tanda baca diabaikan, angka desimal dan pecahan tetap utuh.
 * `rapat` = tanpa spasi antar huruf, supaya "Batamerah" = "Bata merah".
 */
function kataNama(nama: string): Kata {
  const ada = cacheKata.get(nama)
  if (ada) return ada
  const kata = pecahKata(nama)
  const hasil = { kata, rapat: kata.join(' ').replace(/([a-z]) (?=[a-z])/g, '$1') }
  if (cacheKata.size > 20_000) cacheKata.clear()
  cacheKata.set(nama, hasil)
  return hasil
}

/** Beda paling banyak satu huruf (ganti, kurang, atau lebih). */
function bedaSatuHuruf(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  let j = 0
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
  return Math.max(a.length, b.length) - i - j <= 1
}
/** Kata pendek dan angka harus persis: "kelas II" bukan "kelas III", "bata" bukan "batu". */
const samaKata = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && !/\d/.test(a + b) && bedaSatuHuruf(a, b))

/** Semua kata `kecil` punya pasangan sendiri di `besar`. */
function termuat(kecil: string[], besar: string[]): boolean {
  if (kecil.length > besar.length) return false
  const sisa = [...besar]
  return kecil.every((k) => { const i = sisa.findIndex((x) => samaKata(k, x)); if (i < 0) return false; sisa.splice(i, 1); return true })
}

/** Nama yang sama walau beda huruf besar, spasi, tanda baca, urutan kata, atau salah ketik satu huruf. */
export function samaNama(a: string, b: string): boolean {
  const x = kataNama(a), y = kataNama(b)
  if (!x.kata.length || !y.kata.length) return false
  return x.rapat === y.rapat || (x.kata.length === y.kata.length && termuat(x.kata, y.kata))
}

/** Sumber daya yang mungkin dimaksud: nama sama dulu, lalu yang salah satunya memuat yang lain ("Semen" dan "Semen Portland"). */
export function cariMirip<S extends Pick<SumberDaya, 'nama' | 'jenis'>>(nama: string, jenis: JenisSumberDaya, daftar: S[], maks = 3): S[] {
  const x = kataNama(nama).kata
  const bernama = (k: string[]) => k.some((y) => /[a-z]{3}/.test(y))
  if (!bernama(x)) return []
  return daftar.flatMap((s) => {
    if (s.jenis !== jenis) return []
    if (samaNama(nama, s.nama)) return [{ s, n: 0 }]
    const y = kataNama(s.nama).kata
    return bernama(y) && (termuat(x, y) || termuat(y, x)) ? [{ s, n: 1 + Math.abs(x.length - y.length) }] : []
  }).sort((a, b) => a.n - b.n).slice(0, maks).map((k) => k.s)
}

type SdKerapian = Pick<SumberDaya, 'id' | 'kode' | 'nama' | 'jenis' | 'satuan' | 'kategori'>
/**
 * Hal yang perlu dirapikan per sumber daya (id → alasan). Nama kembar hanya diperiksa bila `kembarDengan` diisi:
 * isi kumpulan resmi mengikuti dokumennya, jadi nama yang sama di sana tidak dianggap salah.
 */
export function perluDirapikan(sd: SdKerapian[], berharga: (id: string) => boolean, kembarDengan: SdKerapian[] | null): Map<string, string[]> {
  const hasil = new Map<string, string[]>()
  for (const s of sd) {
    const alasan: string[] = []
    if (s.jenis === 'bahan' && !s.kategori?.trim() && !tebakKategori(s)) alasan.push('Belum ada kategori')
    if (!berharga(s.id)) alasan.push('Belum ada harga')
    const kembar = kembarDengan?.find((x) => x.id !== s.id && x.jenis === s.jenis && samaSatuan(x.satuan, s.satuan) && samaNama(x.nama, s.nama))
    if (kembar) alasan.push(`Mirip ${kembar.kode}`)
    if (alasan.length) hasil.set(s.id, alasan)
  }
  return hasil
}
