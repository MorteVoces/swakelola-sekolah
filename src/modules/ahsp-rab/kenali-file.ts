// Satu tombol impor: mengenali isi file Excel RAB. Urutannya: file lengkap tim (harga, analisa, RAB), template web,
// lalu tabel RAB biasa. Murni; file dibaca di excel-io.bacaWorkbook.
import { parseRab, type Galat, type RabImpor } from './excel-core'
import { adaKepalaRab, parseRabPintar } from './impor-pintar'
import { bacaWorkbookTim, type HasilWorkbook, type SheetMentah } from './impor-workbook'

export type IsiFile =
  | { jenis: 'tim'; hasil: HasilWorkbook }
  | { jenis: 'rab'; data: RabImpor; galat: Galat[]; sheet: string }
  | { jenis: 'asing'; pesan: string }

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
/** Kepala template web: Kategori dan Ruang (template lama: Menu) ada di baris pertama. */
const templateWeb = (s: SheetMentah) => { const k = (s.rows[0] ?? []).map(norm); return k.includes('kategori') && (k.includes('ruang') || k.includes('menu')) }

export function kenaliFile(sheets: SheetMentah[], ahsp: { kode: string; uraian: string; satuan: string }[]): IsiFile {
  const tim = bacaWorkbookTim(sheets)
  if (tim?.sheetRab.length) return { jenis: 'tim', hasil: tim }
  const template = sheets.find(templateWeb)
  if (template) return { jenis: 'rab', sheet: template.nama, ...parseRab(template.rows, new Set(ahsp.map((a) => a.kode))) }
  const biasa = sheets.find((s) => adaKepalaRab(s.rows))
  if (biasa) { const r = parseRabPintar(biasa.rows, ahsp); return { jenis: 'rab', sheet: biasa.nama, data: r.data, galat: r.galat } }
  return { jenis: 'asing', pesan: 'Tabel RAB tidak ditemukan di file ini. Pastikan ada kolom Uraian dan Volume, atau pakai template.' }
}
