// Analisa harga satuan pekerjaan yang terpakai di RAB (bukan seluruh pustaka): komponen tenaga/bahan/alat × koefisien × harga.
import type { JenisSumberDaya, RabItem, RabKomponen } from '../../lib/db-types'
import { dariRupiah, kali, keRupiah, parseDes, type Des } from './desimal'
import { hargaSatuanAhsp } from './ahsp-core'

export interface BarisAnalisa { kode: string; nama: string; satuan: string; koefisien: Des; harga: bigint | null; jumlah: bigint | null }
export interface KelompokAnalisa { jenis: JenisSumberDaya; baris: BarisAnalisa[]; subtotal: bigint }
export interface Analisa { ahsp_id: string; uraian: string; satuan: string; itemIds: string[]; kelompok: KelompokAnalisa[]; hargaSatuan: bigint | null }

const URUT_JENIS: JenisSumberDaya[] = ['upah', 'bahan', 'alat']
export const LABEL_JENIS_ANALISA: Record<JenisSumberDaya, string> = { upah: 'Tenaga kerja', bahan: 'Bahan', alat: 'Peralatan' }

/** Satu analisa per AHSP, urut kemunculan pertama di RAB; komponen dari item pertama yang memakainya. */
export function analisaTerpakai(item: RabItem[], komponen: RabKomponen[]): Analisa[] {
  const per = new Map<string, Analisa>()
  for (const i of [...item].sort((a, b) => a.urutan - b.urutan)) {
    if (!i.ahsp_id || i.harga_manual !== null) continue
    const ada = per.get(i.ahsp_id)
    if (ada) { ada.itemIds.push(i.id); continue }
    const k = komponen.filter((x) => x.rab_item_id === i.id).map((x) => ({
      sumber_daya_id: x.sumber_daya_id, kode: x.kode, nama: x.nama, jenis: x.jenis, satuan: x.satuan,
      koefisien: parseDes(String(x.koefisien)) ?? 0n, harga: x.harga === null ? null : BigInt(x.harga),
    }))
    const kelompok = URUT_JENIS.map((jenis) => {
      const baris = k.filter((x) => x.jenis === jenis).map((x) => ({
        kode: x.kode, nama: x.nama, satuan: x.satuan, koefisien: x.koefisien, harga: x.harga,
        jumlah: x.harga === null ? null : keRupiah(kali(x.koefisien, dariRupiah(x.harga))),
      }))
      return { jenis, baris, subtotal: baris.reduce((s, b) => s + (b.jumlah ?? 0n), 0n) }
    }).filter((g) => g.baris.length)
    per.set(i.ahsp_id, { ahsp_id: i.ahsp_id, uraian: i.uraian, satuan: i.satuan, itemIds: [i.id], kelompok, hargaSatuan: hargaSatuanAhsp(k).harga })
  }
  return [...per.values()]
}
