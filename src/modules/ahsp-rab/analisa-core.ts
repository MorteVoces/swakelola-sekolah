// Analisa harga satuan pekerjaan yang terpakai di RAB (bukan seluruh pustaka): komponen tenaga/bahan/alat × koefisien × harga.
import type { JenisSumberDaya, RabItem, RabKomponen } from '../../lib/db-types'
import { dariRupiah, kali, keRupiah, desDb, type Des } from './desimal'
import { rincianAhsp, type Komponen } from './ahsp-core'
import { tkdnAnalisa, tkdnDb } from './tkdn-core'

export interface BarisAnalisa { kode: string; nama: string; satuan: string; koefisien: Des; harga: bigint | null; jumlah: bigint | null; tkdn: Des | null }
export interface KelompokAnalisa { jenis: JenisSumberDaya; baris: BarisAnalisa[]; subtotal: bigint }
export interface Analisa {
  ahsp_id: string; uraian: string; satuan: string; itemIds: string[]; kelompok: KelompokAnalisa[]
  /** D = A + B + C */
  jumlahD: bigint | null
  /** Overhead + profit (%) dan nilainya (E) */
  overhead: number
  nilaiE: bigint | null
  /** F = D + E */
  hargaSatuan: bigint | null
  /** TKDN gabungan (%) dan nama komponen yang persennya belum diisi. */
  tkdn: { persen: Des | null; kurang: string[] }
}

const URUT_JENIS: JenisSumberDaya[] = ['upah', 'bahan', 'alat']
export const LABEL_JENIS_ANALISA: Record<JenisSumberDaya, string> = { upah: 'Tenaga kerja', bahan: 'Material', alat: 'Peralatan' }
/** Huruf bagian analisa format A–F. */
export const HURUF_JENIS: Record<JenisSumberDaya, 'A' | 'B' | 'C'> = { upah: 'A', bahan: 'B', alat: 'C' }

export type RincianAnalisa = Pick<Analisa, 'kelompok' | 'jumlahD' | 'overhead' | 'nilaiE' | 'hargaSatuan' | 'tkdn'>

/** Susun rincian A–F dari komponen (koefisien × harga) dan O&P (%). */
export function susunAnalisa(k: Komponen[], overhead: number): RincianAnalisa {
  const kelompok = URUT_JENIS.map((jenis) => {
    const baris = k.filter((x) => x.jenis === jenis).map((x) => ({
      kode: x.kode, nama: x.nama, satuan: x.satuan, koefisien: x.koefisien, harga: x.harga,
      jumlah: x.harga === null ? null : keRupiah(kali(x.koefisien, dariRupiah(x.harga))), tkdn: x.tkdn ?? null,
    }))
    return { jenis, baris, subtotal: baris.reduce((s, b) => s + (b.jumlah ?? 0n), 0n) }
  }).filter((g) => g.baris.length)
  const r = rincianAhsp(k, overhead)
  return { kelompok, jumlahD: r.d, overhead, nilaiE: r.e, hargaSatuan: r.f, tkdn: tkdnAnalisa(k) }
}

/** Satu analisa per AHSP, urut kemunculan pertama di RAB; komponen dari item pertama yang memakainya. */
export function analisaTerpakai(item: RabItem[], komponen: RabKomponen[]): Analisa[] {
  const per = new Map<string, Analisa>()
  for (const i of [...item].sort((a, b) => a.urutan - b.urutan)) {
    if (!i.ahsp_id || i.harga_manual !== null) continue
    const ada = per.get(i.ahsp_id)
    if (ada) { ada.itemIds.push(i.id); continue }
    const k = komponen.filter((x) => x.rab_item_id === i.id).map((x) => ({
      sumber_daya_id: x.sumber_daya_id, kode: x.kode, nama: x.nama, jenis: x.jenis, satuan: x.satuan,
      koefisien: desDb(x.koefisien) ?? 0n, harga: x.harga === null ? null : BigInt(x.harga), tkdn: tkdnDb(x.tkdn_persen),
    }))
    const overhead = Number(i.overhead_persen ?? 0) || 0
    const r = susunAnalisa(k, overhead)
    per.set(i.ahsp_id, { ahsp_id: i.ahsp_id, uraian: i.uraian, satuan: i.satuan, itemIds: [i.id], ...r })
  }
  return [...per.values()]
}
