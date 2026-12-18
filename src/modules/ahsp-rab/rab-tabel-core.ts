// RAB satu tabel ala RumpakaSupervisor: menu (A, B, …) → kelompok (I, II, …) → item (1, 2, …),
// plus rekap per menu dengan PPN opsional. Murni, tanpa React/Supabase.
import type { KategoriMenu, RabItem, RabMenu } from '../../lib/db-types'
import { terbilang } from '../../lib/terbilang'
import type { HasilRab } from './ahsp-core'
import { SKALA } from './desimal'
import { susunHierarki } from './kelompok-core'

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
  | { jenis: 'kelompok'; kunci: string; menuId: string; nomor: string; nama: string; jumlah: bigint }
  | { jenis: 'item'; id: string; nomor: string; menuId: string; kelompok: string }
  | { jenis: 'tambah'; menuId: string; kelompok: string }

export const desKeAngka = (d: bigint | undefined) => (d === undefined ? 0 : Number(d) / Number(SKALA))

export function judulMenu(m: Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>): string {
  return `${LABEL_KATEGORI[m.kategori]} · ${m.nama} (${m.jumlah} ${m.satuan.toLowerCase()})`
}

export function susunTabelRab(menu: RabMenu[], item: RabItem[], hasil: HasilRab, bolehUbah: boolean): BarisTabel[] {
  const jumlahPer = new Map(hasil.baris.map((h) => [h.id, h.jumlah ?? 0n]))
  const total = hasil.total
  const out: BarisTabel[] = []
  susunHierarki(menu, item).forEach(({ menu: m, kelompok }, i) => {
    const jumlah = hasil.perMenu[m.id] ?? 0n
    out.push({ jenis: 'menu', id: m.id, nomor: hurufMenu(i), judul: judulMenu(m), jumlah, bobot: total === 0n ? 0 : (Number(jumlah) / Number(total)) * 100 })
    for (const k of kelompok) {
      out.push({ jenis: 'kelompok', kunci: `${m.id}:${k.nama}`, menuId: m.id, nomor: k.nomor, nama: k.nama, jumlah: k.baris.reduce((s, b) => s + (jumlahPer.get(b.id) ?? 0n), 0n) })
      k.baris.forEach((b, j) => out.push({ jenis: 'item', id: b.id, nomor: String(j + 1), menuId: m.id, kelompok: k.nama }))
      if (bolehUbah) out.push({ jenis: 'tambah', menuId: m.id, kelompok: k.nama })
    }
    if (bolehUbah && kelompok.length === 0) out.push({ jenis: 'tambah', menuId: m.id, kelompok: '' })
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
