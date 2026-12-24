// Buku uang Team Leader (murni): uang masuk dan keluar per proyek, terpisah dari buku resmi sekolah.
import { parseRupiah } from '../../lib/format'

export type JenisUang = 'masuk' | 'keluar'
export const LABEL_JENIS_UANG: Record<JenisUang, string> = { masuk: 'Uang masuk', keluar: 'Uang keluar' }

export interface UangTl {
  id: string; proyek_id: string; tanggal: string; jenis: JenisUang; nominal: number; uraian: string; pihak: string
  bukti_path: string | null; bukti_nama: string; dibuat_oleh: string | null; dibuat_pada: string
}
export type IsiUang = Pick<UangTl, 'proyek_id' | 'tanggal' | 'jenis' | 'nominal' | 'uraian' | 'pihak'>
export interface FormUang { proyek_id: string; tanggal: string; jenis: JenisUang; nominal: string; uraian: string; pihak: string }

export function jumlahUang(xs: Pick<UangTl, 'jenis' | 'nominal'>[]) {
  let masuk = 0, keluar = 0
  for (const x of xs) if (x.jenis === 'masuk') masuk += x.nominal; else keluar += x.nominal
  return { masuk, keluar, sisa: masuk - keluar }
}

/** Satu baris per proyek; proyek arsip hanya ikut bila sudah punya catatan uang. */
export function uangPerProyek<P extends { id: string; diarsipkan_pada?: string | null }>(proyek: P[], uang: UangTl[]) {
  return proyek.flatMap((p) => {
    const xs = uang.filter((u) => u.proyek_id === p.id)
    return p.diarsipkan_pada && !xs.length ? [] : [{ proyek: p, catatan: xs.length, ...jumlahUang(xs) }]
  })
}

export interface SaringUang { proyek: string; jenis: '' | JenisUang; bulan: string; cari: string }
export function saringUang(uang: UangTl[], s: SaringUang): UangTl[] {
  const kata = s.cari.trim().toLowerCase()
  return uang.filter((u) => (!s.proyek || u.proyek_id === s.proyek) && (!s.jenis || u.jenis === s.jenis) && (!s.bulan || u.tanggal.startsWith(s.bulan))
    && (!kata || `${u.uraian} ${u.pihak}`.toLowerCase().includes(kata)))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat_pada.localeCompare(a.dibuat_pada))
}

export type GalatUang = Partial<Record<keyof FormUang, string>>
export function periksaUang(f: FormUang): { isi: IsiUang | null; galat: GalatUang } {
  const nominal = parseRupiah(f.nominal)
  const galat: GalatUang = {}
  if (!f.proyek_id) galat.proyek_id = 'Pilih proyek'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggal)) galat.tanggal = 'Isi tanggal'
  if (!nominal) galat.nominal = 'Isi nominal lebih dari 0'
  if (!f.uraian.trim()) galat.uraian = 'Isi keterangan'
  if (Object.keys(galat).length || !nominal) return { isi: null, galat }
  return { isi: { proyek_id: f.proyek_id, tanggal: f.tanggal, jenis: f.jenis, nominal, uraian: f.uraian.trim(), pihak: f.pihak.trim() }, galat }
}
