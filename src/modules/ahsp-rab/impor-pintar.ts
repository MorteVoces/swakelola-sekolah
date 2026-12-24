// Impor pintar: membaca file RAB buatan perencana (tata letak bebas) menjadi menu → kelompok → item.
// Kepala tabel dicari otomatis (kolom Uraian & Volume); baris huruf (A, B) = judul/menu, romawi (I, II) = sub-judul,
// baris bervolume = item. Item dicocokkan ke AHSP lewat kode lalu uraian; selain itu analisanya dipilih perencana di tabel RAB.
import type { KategoriMenu } from '../../lib/db-types'
import { keRupiah, parseDes, type Des } from './desimal'
import type { Galat } from './excel-core'

export interface RabImporPintar {
  menu: { kategori: KategoriMenu; nama: string; jumlah: number; satuan: string }[]
  item: { menuIndex: number; kelompok: string; kode_ahsp: string | null; uraian: string; satuan: string; volume: Des; harga_manual: bigint | null }[]
}

const teks = (v: unknown) => String(v ?? '').trim()
const norm = (v: unknown) => teks(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const angka = (v: unknown): Des | null => (typeof v === 'number' ? parseDes(v) : teks(v) ? parseDes(teks(v).replace(/^rp\.?\s*/i, '')) : null)
const RINGKASAN = /^(sub ?total|jumlah|total|terbilang|dibulatkan|pembulatan|ppn|grand total)/i
const judulKata = (s: string) => s.toLowerCase().replace(/(^|\s|\()(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())

/** Apakah baris-baris ini memuat kepala tabel RAB (kolom Uraian & Volume)? */
export const adaKepalaRab = (rows: readonly (readonly unknown[])[]) => cariKepala(rows) !== null

function cariKepala(rows: readonly (readonly unknown[])[]) {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const r = rows[i] ?? []
    const cari = (re: RegExp, kecuali?: RegExp) => r.findIndex((c) => re.test(teks(c)) && !(kecuali?.test(teks(c))))
    const uraian = cari(/uraian|pekerjaan|deskripsi/i)
    const volume = cari(/^vol/i)
    if (uraian < 0 || volume < 0) continue
    return {
      baris: i, uraian, volume,
      no: cari(/^no\.?$|^nomor/i),
      kode: cari(/kode|analisa|ahsp/i),
      satuan: cari(/^sat/i),
      harga: cari(/harga/i, /jumlah|total/i),
    }
  }
  return null
}

/** Kategori bangunan yang ditebak dari namanya. */
export function kategoriMenu(nama: string): KategoriMenu {
  if (/rehab/i.test(nama)) return 'rehabilitasi'
  if (/mana(ge|je)men|persiapan|perencanaan|pengawasan|pengelolaan/i.test(nama)) return 'management'
  if (/sanitasi/i.test(nama)) return 'sanitasi'
  if (/perabot|mebel|meubel/i.test(nama)) return 'perabot'
  // "Bangunan" saja bukan penanda bangun baru.
  if (/\bbaru\b|pembangunan|\bbangun baru\b/i.test(nama)) return 'bangun_baru'
  return 'rehabilitasi'
}

/** Baris judul pertama di bawah kepala tabel bernomor romawi (I., II.): sheet ini satu bangunan, judulnya langsung pekerjaan. */
export function judulRomawi(rows: readonly (readonly unknown[])[]): boolean {
  const k = cariKepala(rows)
  if (!k || k.no < 0) return false
  const r = rows.slice(k.baris + 1).find((x) => teks(x[k.uraian]) && teks(x[k.volume]) === '')
  return !!r && /^[IVX]+\.?$/.test(teks(r[k.no]))
}

/** Nama, kategori, dan jumlah bangunan dari nama sheet ("RAB 3 R.Kelas" jadi 3 ruang kelas); kategori yang tidak terbaca dilihat dari judul tabelnya. */
export function bangunanDariSheet(sheet: string, judul: string): RabImporPintar['menu'][number] {
  const inti = sheet.replace(/^\s*rab\b[\s._-]*/i, '').replace(/\bR\.\s*/g, 'Ruang ').replace(/\s+/g, ' ').trim() || sheet.trim()
  const m = /^(\d+)\s+(.+)$/.exec(inti)
  const nama = m ? m[2] : inti
  const dariNama = kategoriMenu(nama)
  const kategori = dariNama !== 'rehabilitasi' || /rehab/i.test(nama) ? dariNama : /pembangunan|\bbaru\b/i.test(judul) ? 'bangun_baru' : 'rehabilitasi'
  return { kategori, nama, jumlah: m ? Number(m[1]) : 1, satuan: kategori === 'management' ? 'Ls' : 'Ruang' }
}

/** `bangunan` diisi = seluruh tabel satu bangunan: romawi jadi judul, huruf jadi sub judul. */
export function parseRabPintar(rows: readonly (readonly unknown[])[], ahsp: { kode: string; uraian: string; satuan: string }[], bangunan?: RabImporPintar['menu'][number]) {
  const data: RabImporPintar = { menu: [], item: [] }
  const galat: Galat[] = []
  const k = cariKepala(rows)
  if (!k) return { data, galat: [{ baris: 1, pesan: 'Kepala tabel tidak ditemukan: perlu kolom Uraian dan Volume' }], ringkas: { menu: 0, item: 0, ahsp: 0, lumpsum: 0 } }
  const kodeAda = new Set(ahsp.map((a) => a.kode))
  const perUraian = new Map<string, string>()
  for (const a of ahsp) if (!perUraian.has(norm(a.uraian))) perUraian.set(norm(a.uraian), a.kode)
  let menu = -1
  let kelompok = ''
  let judul = ''
  let nSub = 0
  if (bangunan) { data.menu.push(bangunan); menu = 0 }
  const tambahMenu = (namaMentah: string) => {
    const m = /\((\d+)\s*([^)]*)\)\s*$/.exec(namaMentah)
    const nama = judulKata(namaMentah.replace(/\((\d+)\s*[^)]*\)\s*$/, '').trim())
    const kategori = kategoriMenu(nama)
    data.menu.push({ kategori, nama, jumlah: m ? Number(m[1]) : 1, satuan: m?.[2]?.trim() ? judulKata(m[2].trim()) : kategori === 'management' ? 'Ls' : 'Ruang' })
    menu = data.menu.length - 1
    kelompok = ''
  }
  for (let i = k.baris + 1; i < rows.length; i++) {
    const r = rows[i] ?? []
    const uraian = teks(r[k.uraian])
    const no = k.no >= 0 ? teks(r[k.no]) : ''
    // baris penomoran kolom (1, 2, 3, ...) di bawah kepala
    if (r.filter((c) => teks(c) !== '').every((c, j) => Number(teks(c)) === j + 1) && r.some((c) => teks(c) !== '')) continue
    if (!uraian || RINGKASAN.test(uraian) || RINGKASAN.test(no)) continue
    const adaVolume = teks(r[k.volume]) !== ''
    if (!adaVolume) {
      // Bersatuan atau berharga tetapi volume kosong = item yang lupa diisi volumenya, bukan judul: laporkan supaya uangnya tidak hilang.
      if ((k.satuan >= 0 && teks(r[k.satuan]) !== '') || (k.harga >= 0 && teks(r[k.harga]) !== '')) {
        galat.push({ baris: i + 1, pesan: `${uraian}: volume kosong` })
        continue
      }
      // Penanda bisa di kolom No atau di depan uraian ("A. PEKERJAAN ..."). C, D, I, V, X bisa huruf judul atau romawi:
      // huruf judul berikutnya (A, B, C, ...) diutamakan sebagai judul.
      const tanda = (no || (/^([A-Z]|[IVXLC]+)[.)]\s+/i.exec(uraian)?.[1] ?? '')).replace(/[.)]$/, '').toUpperCase()
      const hurufKecil = /^[a-z](\.\d+)?[.)]?$/.test(no || (/^([a-z])[.)]\s/.exec(uraian)?.[1] ?? ''))
      const teksJudul = no ? uraian : uraian.replace(/^([A-Z]|[IVXLC]+)[.)]\s+/i, '')
      if (bangunan) {
        const sub = !!judul && (tanda === String.fromCharCode(65 + nSub) || !/^[IVXLC]+$/.test(tanda))
        if (sub) nSub++
        else { judul = teksJudul.trim(); nSub = 0 }
        kelompok = sub ? `${judul} › ${teksJudul.trim()}` : judul
        continue
      }
      // Sub judul di file ekspor aplikasi: huruf kecil di bawah judul romawi
      if (hurufKecil && judul) { kelompok = `${judul} › ${teksJudul.trim()}`; continue }
      if (tanda === String.fromCharCode(65 + data.menu.length) || (/^[A-Z]$/.test(tanda) && !/^[IVXLC]+$/.test(tanda))) { tambahMenu(teksJudul); judul = '' }
      else kelompok = judul = teksJudul.trim()
      continue
    }
    if (menu < 0) tambahMenu('Pekerjaan')
    const volume = angka(r[k.volume])
    if (volume === null || volume < 0n) { galat.push({ baris: i + 1, pesan: `${uraian}: volume '${teks(r[k.volume])}' tidak terbaca` }); continue }
    const kodeSel = k.kode >= 0 ? teks(r[k.kode]) : ''
    const kode = kodeSel && kodeAda.has(kodeSel) ? kodeSel : perUraian.get(norm(uraian)) ?? null
    const harga = k.harga >= 0 ? angka(r[k.harga]) : null
    data.item.push({
      menuIndex: menu, kelompok, kode_ahsp: kode, uraian, satuan: k.satuan >= 0 ? teks(r[k.satuan]) : '',
      volume, // Tidak cocok analisa mana pun: harga file dipertahankan (0 bila kosong), analisanya dipilih di tabel RAB
      harga_manual: kode ? null : harga === null || harga < 0n ? 0n : keRupiah(harga),
    })
  }
  const ahspN = data.item.filter((x) => x.kode_ahsp).length
  return { data, galat, ringkas: { menu: data.menu.length, item: data.item.length, ahsp: ahspN, lumpsum: data.item.length - ahspN } }
}

/** Database lama belum mengenal Management dan Sanitasi: keduanya masuk ke kategori lama yang terdekat supaya impor tetap jalan. */
export const kategoriLama = <T extends { menu: RabImporPintar['menu'] }>(d: T): T =>
  ({ ...d, menu: d.menu.map((m) => ({ ...m, kategori: m.kategori === 'management' ? 'persiapan' as const : m.kategori === 'sanitasi' ? 'bangun_baru' as const : m.kategori })) })
