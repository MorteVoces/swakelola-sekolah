// TKDN (tingkat komponen dalam negeri): persen diisi sekali per sumber daya, lalu dihitung ke analisa, item, bangunan, dan
// total. Hanya informasi: tidak pernah mengubah harga, nilai kontrak, atau Kurva S. Persen kosong = belum diisi, bukan 0.
import { kali, dariRupiah, desDb, keRupiah, parseDesKetik, persen, type Des } from './desimal'
import type { BarisRab, HasilRab, Komponen } from './ahsp-core'

const SERATUS = dariRupiah(100)
const kaliPersen = (nilai: Des, p: Des): Des => kali(nilai, p) / 100n

export interface NilaiTkdn {
  /** Persen terhadap harga; null = belum ada satu pun yang diisi. */
  persen: Des | null
  /** Rupiah komponen dalam negeri dari bagian yang sudah diisi. */
  nilai: bigint | null
  /** Nama yang persennya belum diisi. */
  kurang: string[]
}
export interface HasilTkdn {
  item: Map<string, NilaiTkdn>
  perMenu: Map<string, NilaiTkdn>
  total: NilaiTkdn
}

/** "66,44" → "66.44"; kosong → null; di luar 0 sampai 100 → undefined (tidak sah). */
export function bacaPersenTkdn(teks: string): string | null | undefined {
  const t = teks.replace(/%/g, '').trim()
  if (!t) return null
  const d = parseDesKetik(t)
  if (d === null || d < 0n || d > SERATUS) return undefined
  return String(Math.round(Number(d) / 1e4) / 100)
}

/** TKDN satu analisa = Σ (koefisien × harga × persen) ÷ Σ (koefisien × harga). */
export function tkdnAnalisa(k: Komponen[]): { persen: Des | null; kurang: string[] } {
  const berharga = k.filter((x) => x.harga !== null && x.harga > 0n)
  const kurang = berharga.filter((x) => x.tkdn == null).map((x) => x.nama)
  if (!berharga.length || kurang.length === berharga.length) return { persen: null, kurang }
  let d = 0n
  let kdn = 0n
  for (const x of berharga) {
    const jumlah = kali(x.koefisien, dariRupiah(x.harga!))
    d += jumlah
    kdn += kaliPersen(jumlah, x.tkdn ?? 0n)
  }
  return { persen: persen(kdn, d), kurang }
}

function gabung(xs: { nama: string; jumlah: bigint; t: NilaiTkdn }[]): NilaiTkdn {
  const berharga = xs.filter((x) => x.jumlah > 0n)
  const isi = berharga.filter((x) => x.t.nilai !== null)
  const nilai = isi.reduce((s, x) => s + x.t.nilai!, 0n)
  return {
    persen: isi.length ? persen(dariRupiah(nilai), dariRupiah(berharga.reduce((s, x) => s + x.jumlah, 0n))) : null,
    nilai: isi.length ? nilai : null,
    kurang: berharga.filter((x) => x.t.kurang.length).map((x) => x.nama),
  }
}
/** Gabungan beberapa bagian (bangunan di Rekap, baris RPD) dengan aturan yang sama. */
export const gabungTkdn = gabung

export function hitungTkdn(baris: BarisRab[], hasil: HasilRab): HasilTkdn {
  const jumlah = new Map(hasil.baris.map((h) => [h.id, h.jumlah ?? 0n]))
  const item = new Map<string, NilaiTkdn>()
  const bagian = new Map<string, { nama: string; jumlah: bigint; t: NilaiTkdn }[]>()
  for (const b of baris) {
    const a = b.harga_manual !== null ? { persen: b.tkdn ?? null, kurang: b.tkdn == null ? [b.uraian] : [] } : tkdnAnalisa(b.komponen)
    const j = jumlah.get(b.id)!
    const t: NilaiTkdn = { ...a, nilai: a.persen === null ? null : keRupiah(kaliPersen(dariRupiah(j), a.persen)) }
    item.set(b.id, t)
    const xs = bagian.get(b.menu_id) ?? []
    xs.push({ nama: b.uraian, jumlah: j, t })
    bagian.set(b.menu_id, xs)
  }
  return { item, perMenu: new Map([...bagian].map(([k, xs]) => [k, gabung(xs)])), total: gabung([...bagian.values()].flat()) }
}

/** Persen dari database menjadi Des; kosong tetap null. */
export const tkdnDb = (x: string | number | null | undefined): Des | null => (x == null ? null : desDb(x))
