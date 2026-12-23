// RAB satu tabel ala RumpakaSupervisor: menu (A, B, …) → judul (I) → sub judul (a) → judul kecil (a.1) → item (1, 2, …),
// plus rekap per menu dengan PPN opsional. Murni, tanpa React/Supabase.
import type { KategoriMenu, RabItem, RabMenu } from '../../lib/db-types'
import { terbilang } from '../../lib/terbilang'
import type { HasilRab } from './ahsp-core'
import { SKALA } from './desimal'
import { susunHierarki } from './kelompok-core'
import { romawi } from '../../lib/romawi'

export const LABEL_KATEGORI: Record<KategoriMenu, string> = {
  persiapan: 'Persiapan',
  bangun_baru: 'Bangun baru',
  rehabilitasi: 'Rehabilitasi',
  perabot: 'Perabot',
}

/** 0 → A, 25 → Z, 26 → AA. */
export function hurufMenu(i: number): string {
  let n = i + 1
  let s = ''
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export type BarisTabel =
  | { jenis: 'menu'; id: string; nomor: string; judul: string; jumlah: bigint; bobot: number }
  /** Judul (tingkat 1, I), sub judul (2, a) atau judul kecil (3, a.1); `jalur` = kelompok lengkap sampai tingkat ini. */
  | { jenis: 'kelompok'; kunci: string; menuId: string; nomor: string; nama: string; jumlah: bigint; tingkat: 1 | 2 | 3; jalur: string }
  | { jenis: 'item'; id: string; nomor: string; menuId: string; kelompok: string }
  /** Baris isian item baru; `kelompok` = jalur tujuan (kosong = di akhir menu, kelompok ditebak/diisi). */
  | { jenis: 'tambah'; menuId: string; kelompok?: string }

/** Pemisah tingkat di kolom kelompok: "Pekerjaan beton › Sloof › Sloof S1" (maksimal 3 tingkat). */
export const PEMISAH_KELOMPOK = ' › '
export const jalurKelompok = (k: string) => k.split('›').map((x) => x.trim()).filter(Boolean).slice(0, 3)
const gabung = (xs: string[]) => xs.join(PEMISAH_KELOMPOK)
const huruf = (i: number) => hurufMenu(i).toLowerCase()

export const desKeAngka = (d: bigint | undefined) => (d === undefined ? 0 : Number(d) / Number(SKALA))

export function judulMenu(m: Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>): string {
  return `${LABEL_KATEGORI[m.kategori]} · ${m.nama} (${m.jumlah} ${m.satuan.toLowerCase()})`
}

export interface KepalaJenjang<B> { tingkat: 1 | 2 | 3; nomor: string; nama: string; jalur: string; anggota: B[] }
/** Satu kelompok terdalam: judul-judul yang perlu ditulis sebelum itemnya (berurutan), lalu itemnya. */
export interface GrupJenjang<B> { kepala: KepalaJenjang<B>[]; jalur: string; item: B[] }

/**
 * Menu → judul (I) → sub judul (a) → judul kecil (a.1) → item (1) dari kolom kelompok "Judul › Sub judul › Judul kecil".
 * Judul yang sama selalu berkumpul (urut kemunculan pertama); `bakal` = judul baru yang belum berisi item.
 * Dipakai tabel RAB, cetak, dan ekspor Excel supaya penomorannya sama.
 */
export function susunBerjenjang<M extends { id: string; urutan: number }, B extends { menu_id: string; uraian: string; kelompok?: string | null; urutan?: number }>(
  menu: M[], item: B[], bakal: { menuId: string; jalur: string }[] = [],
): { menu: M; grup: GrupJenjang<B>[] }[] {
  return susunHierarki(menu, item).map(({ menu: m, kelompok }) => {
    const isi = new Map(kelompok.map((k) => [gabung(jalurKelompok(k.nama)) || k.nama, k.baris]))
    for (const b of bakal) if (b.menuId === m.id && !isi.has(gabung(jalurKelompok(b.jalur)))) isi.set(gabung(jalurKelompok(b.jalur)), [])
    const urutPrefix = new Map<string, number>()
    for (const jalur of isi.keys()) jalurKelompok(jalur).forEach((_, t, xs) => { const k = gabung(xs.slice(0, t + 1)); if (!urutPrefix.has(k)) urutPrefix.set(k, urutPrefix.size) })
    const kunciUrut = (jalur: string) => { const xs = jalurKelompok(jalur); return [0, 1, 2].map((t) => (t < xs.length ? urutPrefix.get(gabung(xs.slice(0, t + 1)))! : -1)) }
    const jalurUrut = [...isi.keys()].sort((a, b) => { const x = kunciUrut(a), y = kunciUrut(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] })
    const anggota = (pre: string) => [...isi].filter(([j]) => j === pre || j.startsWith(pre + PEMISAH_KELOMPOK)).flatMap(([, xs]) => xs)
    const nomor = [0, 0, 0]
    let sebelum: string[] = []
    const grup = jalurUrut.map((jalur) => {
      const xs = jalurKelompok(jalur)
      const kepala: KepalaJenjang<B>[] = []
      xs.forEach((nama, t) => {
        if (sebelum[t] === nama && sebelum.slice(0, t).join('|') === xs.slice(0, t).join('|')) return
        nomor[t]++
        for (let u = t + 1; u < 3; u++) nomor[u] = 0
        const no = t === 0 ? romawi(nomor[0]) : t === 1 ? huruf(nomor[1] - 1) : `${huruf(nomor[1] - 1)}.${nomor[2]}`
        const pre = gabung(xs.slice(0, t + 1))
        kepala.push({ tingkat: (t + 1) as 1 | 2 | 3, nomor: no, nama, jalur: pre, anggota: anggota(pre) })
        sebelum = xs.slice(0, t + 1)
      })
      sebelum = xs
      return { kepala, jalur, item: isi.get(jalur)! }
    })
    return { menu: m, grup }
  })
}

export function susunTabelRab(
  menu: RabMenu[], item: RabItem[], hasil: HasilRab, bolehUbah: boolean,
  o: { bakal?: { menuId: string; jalur: string }[]; tambahDi?: { menuId: string; jalur: string } | null } = {},
): BarisTabel[] {
  const jumlahPer = new Map(hasil.baris.map((h) => [h.id, h.jumlah ?? 0n]))
  const total = hasil.total
  const out: BarisTabel[] = []
  susunBerjenjang(menu, item, o.bakal).forEach(({ menu: m, grup }, i) => {
    const jumlah = hasil.perMenu[m.id] ?? 0n
    out.push({ jenis: 'menu', id: m.id, nomor: hurufMenu(i), judul: judulMenu(m), jumlah, bobot: total === 0n ? 0 : (Number(jumlah) / Number(total)) * 100 })
    for (const g of grup) {
      for (const k of g.kepala) {
        out.push({ jenis: 'kelompok', kunci: `${m.id}:${k.jalur}`, menuId: m.id, nomor: k.nomor, nama: k.nama, tingkat: k.tingkat, jalur: k.jalur,
          jumlah: k.anggota.reduce((s, b) => s + (jumlahPer.get(b.id) ?? 0n), 0n) })
      }
      g.item.forEach((b, j) => out.push({ jenis: 'item', id: b.id, nomor: String(j + 1), menuId: m.id, kelompok: g.jalur }))
      if (bolehUbah && (g.item.length === 0 || (o.tambahDi?.menuId === m.id && o.tambahDi.jalur === g.jalur))) out.push({ jenis: 'tambah', menuId: m.id, kelompok: g.jalur })
    }
    // Satu baris isian di akhir tiap menu (seperti baris kosong di Excel); kelompok ditebak dari uraian atau diisi.
    if (bolehUbah) out.push({ jenis: 'tambah', menuId: m.id })
  })
  return out
}

export interface Rekap {
  baris: { nomor: string; judul: string; jumlah: bigint; bobot: number }[]
  jumlah: bigint
  ppn: bigint
  total: bigint
  dibulatkan: bigint
  terbilang: string
}

/** PPN = round(jumlah × persen / 100) bila aktif; dibulatkan = ke bawah kelipatan 1.000. */
export function rekapRab(menu: RabMenu[], hasil: HasilRab, ppn: { aktif: boolean; persen: number }): Rekap {
  const urut = [...menu].sort((a, b) => a.urutan - b.urutan)
  const jumlah = hasil.total
  const baris = urut.map((m, i) => {
    const j = hasil.perMenu[m.id] ?? 0n
    return { nomor: hurufMenu(i), judul: judulMenu(m), jumlah: j, bobot: jumlah === 0n ? 0 : (Number(j) / Number(jumlah)) * 100 }
  })
  const pajak = ppn.aktif ? BigInt(Math.round((Number(jumlah) * ppn.persen) / 100)) : 0n
  const total = jumlah + pajak
  const dibulatkan = (total / 1000n) * 1000n
  return { baris, jumlah, ppn: pajak, total, dibulatkan, terbilang: terbilang(Number(dibulatkan)) }
}
