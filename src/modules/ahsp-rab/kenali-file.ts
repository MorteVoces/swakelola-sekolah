// Satu tombol impor: mengenali isi file Excel RAB. Urutannya: file lengkap tim (harga, analisa, RAB), template web,
// lalu tabel RAB biasa. Murni; file dibaca di excel-io.bacaWorkbook.
import { parseRab, type Galat, type RabImpor } from './excel-core'
import { adaKepalaRab, bangunanDariSheet, judulRomawi, parseRabPintar, type RabImporPintar } from './impor-pintar'
import { bacaWorkbookTim, type HasilWorkbook, type SheetMentah } from './impor-workbook'

export type IsiFile =
  | { jenis: 'tim'; hasil: HasilWorkbook }
  | { jenis: 'rab'; data: RabImpor; galat: Galat[]; sheet: string }
  | { jenis: 'asing'; pesan: string }

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
/** Kepala template web: Kategori dan Bangunan (template lama: Ruang, Menu) ada di baris pertama. */
const templateWeb = (s: SheetMentah) => { const k = (s.rows[0] ?? []).map(norm); return k.includes('kategori') && (k.includes('bangunan') || k.includes('ruang') || k.includes('menu')) }

const BUKAN_RAB = /^(bv|bd|bq|boq|jp|vol|volume|backup|rpd|rekap|recap|analisa|ahsp|cover)\b/i
/** Semua tulisan di atas kepala tabel, tempat judul seperti "RAB Pembangunan Toilet". */
const judulTabel = (s: SheetMentah) => s.rows.slice(0, 3).flat().map((x) => String(x ?? '')).join(' ')

export function kenaliFile(sheets: SheetMentah[], ahsp: { kode: string; uraian: string; satuan: string }[]): IsiFile {
  const tim = bacaWorkbookTim(sheets)
  if (tim?.sheetRab.length) return { jenis: 'tim', hasil: tim }
  const template = sheets.find(templateWeb)
  if (template) return { jenis: 'rab', sheet: template.nama, ...parseRab(template.rows, new Set(ahsp.map((a) => a.kode))) }
  // Satu sheet satu bangunan (RAB 3 R.Kelas, RAB Perpus, ...): sheet tersembunyi, rekap, dan hitungan volume dilewati.
  const terlihat = sheets.filter((s) => !s.tersembunyi && !BUKAN_RAB.test(s.nama.trim()) && adaKepalaRab(s.rows))
  const perBangunan = terlihat.map((s) => ({ s, ...parseRabPintar(s.rows, ahsp, bangunanDariSheet(s.nama, judulTabel(s))) })).filter((x) => x.data.item.length || x.galat.length)
  if (perBangunan.length > 1 || (perBangunan.length === 1 && judulRomawi(perBangunan[0].s.rows))) {
    const data: RabImporPintar = { menu: perBangunan.map((x) => x.data.menu[0]), item: perBangunan.flatMap((x, menuIndex) => x.data.item.map((i) => ({ ...i, menuIndex }))) }
    return { jenis: 'rab', sheet: perBangunan.map((x) => x.s.nama).join(', '), data, galat: perBangunan.flatMap((x) => x.galat.map((g) => ({ ...g, pesan: `${x.s.nama}: ${g.pesan}` }))) }
  }
  const biasa = terlihat[0] ?? sheets.find((s) => adaKepalaRab(s.rows))
  if (biasa) { const r = parseRabPintar(biasa.rows, ahsp); return { jenis: 'rab', sheet: biasa.nama, data: r.data, galat: r.galat } }
  return { jenis: 'asing', pesan: 'Tabel RAB tidak ditemukan di file ini. Pastikan ada kolom Uraian dan Volume, atau pakai template.' }
}
