// Template Excel untuk impor (harga dasar, analisa, RAB) dengan satu tampilan: lembar Petunjuk, lembar isian (kepala
// tabel beku, dropdown, pemeriksaan isian), lembar Contoh, dan daftar kode/kategori dari web bila ada.
// Lembar isian sengaja kosong supaya baris contoh tidak pernah ikut terimpor.
import type ExcelJS from 'exceljs'
import { KATEGORI_MENU, type JenisSumberDaya } from '../../lib/db-types'
import { KOLOM_TEMPLATE, NAMA_LEMBAR, type JenisTemplate } from './excel-core'
import { kategoriTampil, LABEL_JENIS_SD } from './material-core'
import { LABEL_KATEGORI } from './rab-tabel-core'
import { DAFTAR_SATUAN } from './satuan-core'

/** Daftar yang ikut ditaruh di template supaya kode dan kategorinya tinggal dipilih. */
export interface AcuanTemplate {
  /** Kode yang bisa dirujuk: item harga dasar (template analisa) atau analisa (template RAB). */
  kode?: readonly { kode: string; uraian: string; satuan: string }[]
  /** Kategori harga dasar yang sudah dipakai di web. */
  kategori?: readonly string[]
}

/** Dropdown dan pemeriksaan isian berlaku sampai baris ini; baris di bawahnya tetap ikut terimpor. */
const BARIS_AKHIR = 2001
/** Rupiah lengkap dua desimal; pemisah mengikuti bahasa Excel pemakai (72.500,00). */
export const FORMAT_RP = '#,##0.00'

// Warna mengikuti tabel di web: kepala biru tua (wajib), biru muda (boleh kosong).
const WARNA = { wajib: 'FF02457A', opsional: 'FFC5E2EB', garis: 'FFBFD0DE', teks: 'FF0F2338', redup: 'FF526B84', putih: 'FFFFFFFF' }
const HURUF = { name: 'Calibri', size: 11 }
const GARIS: Partial<ExcelJS.Borders> = Object.fromEntries((['top', 'left', 'bottom', 'right'] as const).map((s) => [s, { style: 'thin', color: { argb: WARNA.garis } }]))
const isiWarna = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const CETAK: Partial<ExcelJS.PageSetup> = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' }

type Rata = 'left' | 'center' | 'right'
interface Kolom {
  wajib: boolean
  isi: string
  lebar: number
  rata?: Rata
  /** '@' = teks, supaya kode seperti 1.10 tidak berubah jadi angka 1,1 */
  format?: string
  cek?: ExcelJS.DataValidation
}
interface Template {
  judul: string
  langkah: string[]
  kolom: Record<string, Kolom>
  contoh: (string | number)[][]
  pilihan?: [string, readonly string[]][]
}

const DESIMAL = 'Desimal: coba ketik 12,5. Kalau berubah jadi 125, Excel ini memakai titik (12.5).'
const daftar = (xs: readonly string[]) => `"${xs.join(',')}"`
const pilih = (xs: readonly string[], bebas = false): ExcelJS.DataValidation => ({
  type: 'list', allowBlank: true, formulae: [daftar(xs)], showErrorMessage: !bebas, errorTitle: 'Pilihan tidak dikenal', error: `Pilih: ${xs.join(', ')}`.slice(0, 225),
})
const RUPIAH: ExcelJS.DataValidation = {
  type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: 'Harga', error: 'Ketik rupiah bulat tanpa titik dan tanpa Rp, misalnya 72500.',
}
const angka = (nama: string, operator: 'greaterThan' | 'greaterThanOrEqual'): ExcelJS.DataValidation => ({
  type: 'decimal', operator, allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: nama,
  error: `${nama} harus angka${operator === 'greaterThan' ? ' lebih dari 0' : ', minimal 0'}.`, showInputMessage: true, promptTitle: nama, prompt: DESIMAL,
})

const JENIS = (['upah', 'bahan', 'alat'] as const satisfies readonly JenisSumberDaya[]).map((j) => LABEL_JENIS_SD[j])
const SATUAN_SD = [...new Set([...DAFTAR_SATUAN.upah, ...DAFTAR_SATUAN.bahan, ...DAFTAR_SATUAN.alat])]
const KATEGORI_RAB = KATEGORI_MENU.map((k) => LABEL_KATEGORI[k])
const SATUAN_KET = 'Pilih dari daftar atau ketik satuan lain.'

const TEMPLATE: Record<JenisTemplate, Template> = {
  SUMBER_DAYA: {
    judul: 'Cara mengisi template harga dasar',
    langkah: [
      'Isi di lembar "Harga Dasar". Satu baris = satu upah, material, atau alat.',
      'Kode tidak boleh sama dalam satu file. Kode yang sudah ada di web akan diperbarui, kode baru akan ditambahkan.',
      'Harga berlaku untuk daerah dan tahun yang sedang dipilih di web saat impor.',
      'Simpan file, lalu di web buka halaman Analisa, tab Harga dasar, klik "Impor Excel".',
    ],
    kolom: {
      Kode: { wajib: true, isi: 'Kode unik, misalnya L.01 (upah), M.01 (material), E.01 (alat).', lebar: 14, format: '@' },
      Uraian: { wajib: true, isi: 'Nama upah, material, atau alat beserta spesifikasinya.', lebar: 46, rata: 'left' },
      Jenis: { wajib: true, isi: `Pilih: ${JENIS.join(', ')}.`, lebar: 13, cek: pilih(JENIS) },
      Kategori: { wajib: false, isi: 'Kelompok tampilan di web. Kalau kosong, kategori lama tetap dipakai.', lebar: 28 },
      Satuan: { wajib: true, isi: SATUAN_KET, lebar: 11, cek: pilih(SATUAN_SD, true) },
      'Harga Dasar (Rp)': { wajib: true, isi: 'Rupiah bulat tanpa titik dan tanpa Rp, misalnya 72500. Titiknya muncul sendiri.', lebar: 20, rata: 'right', format: FORMAT_RP, cek: RUPIAH },
      'TKDN (%)': { wajib: false, isi: 'Persen komponen dalam negeri, 0 sampai 100. Kosong = belum diisi.', lebar: 12, format: '0.00', cek: { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 100], showErrorMessage: true, errorTitle: 'TKDN', error: 'Angka 0 sampai 100.' } },
    },
    contoh: [
      ['L.01', 'Pekerja', 'Upah', 'Upah tenaga kerja', 'OH', 105000, 100],
      ['L.02', 'Tukang batu', 'Upah', 'Upah tenaga kerja', 'OH', 130000, 100],
      ['M.01', 'Semen Portland', 'Material', 'Semen dan agregat', 'kg', 1300, 90],
      ['M.02', 'Pasir pasang', 'Material', 'Semen dan agregat', 'm3', 270000, ''],
      ['E.01', 'Sewa molen 0,3 m3', 'Alat', 'Sewa alat', 'hari', 350000, ''],
    ],
    pilihan: [['Pilihan Jenis', JENIS], ['Pilihan Satuan', SATUAN_SD]],
  },
  AHSP: {
    judul: 'Cara mengisi template analisa',
    langkah: [
      'Isi di lembar "Daftar Analisa". Satu baris = satu komponen (upah, material, atau alat) dari sebuah analisa.',
      'Analisa dengan lima komponen ditulis lima baris: Kode Analisa, Uraian, dan Satuan diulang di setiap baris.',
      'Kode Harga Dasar harus sudah ada di web. Kalau belum ada, impor harga dasarnya dulu.',
      'Analisa dengan kode yang sudah ada di web akan diganti dengan isi file ini.',
      'Simpan file, lalu di web buka halaman Analisa, tab Analisa, klik "Impor Excel".',
    ],
    kolom: {
      'Kode Analisa': { wajib: true, isi: 'Kode analisa, sama untuk semua komponennya, misalnya A.4.4.1.', lebar: 18, format: '@' },
      Uraian: { wajib: true, isi: 'Nama analisa. Wajib di baris pertama setiap analisa.', lebar: 50, rata: 'left' },
      Satuan: { wajib: true, isi: `Satuan analisa, bukan satuan komponen. ${SATUAN_KET}`, lebar: 11, cek: pilih(DAFTAR_SATUAN.pekerjaan, true) },
      'Kode Harga Dasar': { wajib: true, isi: 'Kode upah, material, atau alat dari tab Harga dasar.', lebar: 20, format: '@' },
      Koefisien: { wajib: true, isi: `Kebutuhan komponen per satu satuan analisa, lebih dari 0. ${DESIMAL}`, lebar: 14, format: '0.000###', cek: angka('Koefisien', 'greaterThan') },
      'O&P (%)': { wajib: false, isi: 'Overhead dan profit, 0 sampai 10. Cukup di baris pertama analisa. Kosong = nilai lama dipertahankan, analisa baru 0.', lebar: 10, format: '0.00', cek: { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 10], showErrorMessage: true, errorTitle: 'O&P', error: 'Angka 0 sampai 10.' } },
    },
    contoh: [
      ['A.4.4.1', 'Pasangan dinding bata merah 1:4', 'm2', 'L.01', 0.3, 10],
      ['A.4.4.1', 'Pasangan dinding bata merah 1:4', 'm2', 'L.02', 0.1],
      ['A.4.4.1', 'Pasangan dinding bata merah 1:4', 'm2', 'M.01', 11.5],
      ['A.4.4.1', 'Pasangan dinding bata merah 1:4', 'm2', 'M.02', 0.043],
      ['A.4.4.2', 'Plesteran 1:4 tebal 15 mm', 'm2', 'L.01', 0.3],
      ['A.4.4.2', 'Plesteran 1:4 tebal 15 mm', 'm2', 'M.01', 6.24],
    ],
    pilihan: [['Pilihan Satuan', DAFTAR_SATUAN.pekerjaan]],
  },
  RAB: {
    judul: 'Cara mengisi template RAB',
    langkah: [
      'Isi di lembar "RAB". Satu baris = satu item pekerjaan.',
      'Satu bangunan menjadi satu tab RAB. Semua itemnya memakai Kategori, Bangunan, Jumlah Bangunan, dan Satuan Bangunan yang sama.',
      'Judul dan Sub Judul boleh kosong. Kalau diisi, RAB tersusun berjenjang: Judul (I, II), Sub Judul (A, B), lalu item (1, 2).',
      'Isi Kode Analisa atau Harga Satuan, jangan keduanya. Kalau dua-duanya kosong, analisanya dipilih di web setelah impor.',
      'Simpan file, lalu di web buka halaman RAB proyek, klik "Impor Excel". Isinya ditambahkan di bawah RAB yang sudah ada.',
    ],
    kolom: {
      Kategori: { wajib: true, isi: `Pilih: ${KATEGORI_RAB.join(', ')}.`, lebar: 15, cek: pilih(KATEGORI_RAB) },
      Bangunan: { wajib: true, isi: 'Nama bangunan atau ruang, misalnya Ruang Kelas 1.', lebar: 22, rata: 'left' },
      'Jumlah Bangunan': {
        wajib: false, isi: 'Banyaknya bangunan, bilangan bulat. Kosong = 1.', lebar: 10,
        cek: { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [1], showErrorMessage: true, errorTitle: 'Jumlah Bangunan', error: 'Bilangan bulat, minimal 1.' },
      },
      'Satuan Bangunan': { wajib: false, isi: 'Pilih dari daftar. Kosong = Ruang.', lebar: 12, cek: pilih(DAFTAR_SATUAN.menu, true) },
      Judul: { wajib: false, isi: 'Kelompok pekerjaan, misalnya Pekerjaan beton. Kosong = ditebak dari uraian.', lebar: 24, rata: 'left' },
      'Sub Judul': { wajib: false, isi: 'Bagian dari Judul, misalnya Sloof. Hanya diisi kalau Judul diisi.', lebar: 18, rata: 'left' },
      'Kode Analisa': { wajib: false, isi: 'Kode dari halaman Analisa. Harga satuannya mengikuti analisa.', lebar: 16, format: '@' },
      'Uraian Pekerjaan': { wajib: true, isi: 'Nama pekerjaan, bebas, tidak harus sama dengan nama analisa.', lebar: 42, rata: 'left' },
      Satuan: { wajib: true, isi: SATUAN_KET, lebar: 10, cek: pilih(DAFTAR_SATUAN.pekerjaan, true) },
      Volume: { wajib: true, isi: `Angka, minimal 0. ${DESIMAL}`, lebar: 12, format: '#,##0.00##', cek: angka('Volume', 'greaterThanOrEqual') },
      'Harga Satuan (Rp)': { wajib: false, isi: 'Harga untuk pekerjaan lumpsum (Ls), atau harga sementara untuk pekerjaan yang analisanya dipilih nanti. Rupiah bulat tanpa titik, misalnya 1200000.', lebar: 20, rata: 'right', format: FORMAT_RP, cek: RUPIAH },
    },
    contoh: [
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', 'Pekerjaan persiapan', '', '', 'Pembersihan lokasi', 'ls', 1, 750000],
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', 'Pekerjaan beton', 'Sloof', 'A.4.1.1.7', 'Beton sloof 15/20', 'm3', 0.8, ''],
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', 'Pekerjaan beton', 'Kolom', 'A.4.1.1.7', 'Beton kolom praktis 15/15', 'm3', 0.45, ''],
      ['Bangunan baru', 'Toilet', 1, 'Unit', 'Pekerjaan sanitasi', '', '', 'Pasang kloset duduk', 'bh', 2, 1850000],
    ],
    pilihan: [['Pilihan Kategori', KATEGORI_RAB], ['Pilihan Satuan Bangunan', DAFTAR_SATUAN.menu], ['Pilihan Satuan', DAFTAR_SATUAN.pekerjaan]],
  },
}

/** Nama lembar daftar dari web, sumber dropdown kode dan kategori. */
const LEMBAR_KODE = { AHSP: 'Daftar Harga Dasar', RAB: 'Daftar Kode Analisa' } as const
const LEMBAR_KATEGORI = 'Daftar Kategori'

function kepalaTabel(r: ExcelJS.Row, wajib: (kolom: number) => boolean) {
  r.height = 32
  r.eachCell((c, i) => {
    const w = wajib(i)
    c.numFmt = 'General'
    c.font = { ...HURUF, bold: true, color: { argb: w ? WARNA.putih : WARNA.teks } }
    c.fill = isiWarna(w ? WARNA.wajib : WARNA.opsional)
    c.border = GARIS
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  })
}

const gayaKolom = (k: Pick<Kolom, 'rata' | 'format'>): Partial<ExcelJS.Style> => ({
  numFmt: k.format ?? 'General', border: GARIS, font: { ...HURUF, color: { argb: WARNA.teks } },
  alignment: { horizontal: k.rata ?? 'center', vertical: 'middle', wrapText: k.rata === 'left', indent: k.rata ? 1 : 0 },
})

/**
 * Kepala tabel seragam untuk lembar yang bentuknya sama dengan template (dipakai juga oleh ekspor RAB).
 * Gaya dipasang per kolom, jadi baris yang ditambah pemakai ikut rapi tanpa membuat baris kosong di file.
 */
export function siapkanLembarImpor(ws: ExcelJS.Worksheet, jenis: JenisTemplate): void {
  const kolom = KOLOM_TEMPLATE[jenis].map((k) => TEMPLATE[jenis].kolom[k])
  ws.columns = kolom.map((k) => ({ width: k.lebar, style: gayaKolom(k) }))
  kepalaTabel(ws.addRow([...KOLOM_TEMPLATE[jenis]]), (i) => kolom[i - 1].wajib)
}

function lembarPetunjuk(wb: ExcelJS.Workbook, jenis: JenisTemplate) {
  const t = TEMPLATE[jenis]
  const ws = wb.addWorksheet('Petunjuk', { views: [{ showGridLines: false }], pageSetup: { ...CETAK, printTitlesRow: undefined } })
  ws.columns = [{ width: 5 }, { width: 24 }, { width: 15 }, { width: 92 }]
  const judul = ws.addRow(['', t.judul])
  judul.height = 28
  judul.getCell(2).font = { ...HURUF, bold: true, size: 16, color: { argb: WARNA.wajib } }
  ws.addRow([])
  const umum = [...t.langkah, 'Jangan ubah nama kolom di baris 1. Kalau ada baris yang salah, web menunjukkan nomor barisnya dan belum menyimpan apa pun.']
  umum.forEach((teks, i) => {
    const r = ws.addRow([i + 1, teks])
    ws.mergeCells(r.number, 2, r.number, 4)
    r.height = 20
    r.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' }
    r.getCell(2).alignment = { wrapText: true, vertical: 'middle' }
  })
  ws.addRow([])
  const tabel = (isi: string[]) => {
    const r = ws.addRow(['', ...isi])
    r.height = isi[2].length > 95 ? 34 : 20
    for (const n of [2, 3, 4]) {
      const c = r.getCell(n)
      c.border = GARIS
      c.alignment = { vertical: 'middle', wrapText: true, horizontal: n === 3 ? 'center' : 'left', indent: n === 3 ? 0 : 1 }
    }
    return r
  }
  const kepala = tabel(['Kolom', 'Wajib', 'Isi'])
  for (const n of [2, 3, 4]) { kepala.getCell(n).font = { ...HURUF, bold: true, color: { argb: WARNA.putih } }; kepala.getCell(n).fill = isiWarna(WARNA.wajib) }
  for (const nama of KOLOM_TEMPLATE[jenis]) {
    const k = t.kolom[nama]
    const r = tabel([nama, k.wajib ? 'Ya' : 'Boleh kosong', k.isi])
    r.getCell(2).font = { ...HURUF, bold: true, color: { argb: k.wajib ? WARNA.putih : WARNA.teks } }
    r.getCell(2).fill = isiWarna(k.wajib ? WARNA.wajib : WARNA.opsional)
  }
  ws.addRow([])
  for (const [nama, isi] of t.pilihan ?? []) tabel([nama, '', isi.join(', ')]).getCell(2).font = { ...HURUF, bold: true }
}

function lembarAcuan(wb: ExcelJS.Workbook, nama: string, kolom: [string, Pick<Kolom, 'rata' | 'format' | 'lebar'>][], baris: readonly (readonly string[])[]) {
  const ws = wb.addWorksheet(nama, { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: CETAK, properties: { defaultRowHeight: 20, tabColor: { argb: WARNA.opsional } } })
  ws.columns = kolom.map(([, k]) => ({ width: k.lebar, style: gayaKolom(k) }))
  kepalaTabel(ws.addRow(kolom.map(([k]) => k)), () => true)
  for (const b of baris) ws.addRow([...b])
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: baris.length + 1, column: kolom.length } }
  return { type: 'list', allowBlank: true, formulae: [`'${nama}'!$A$2:$A$${baris.length + 1}`] } satisfies Partial<ExcelJS.DataValidation>
}

export function isiTemplate(wb: ExcelJS.Workbook, jenis: JenisTemplate, acuan: AcuanTemplate = {}): void {
  const t = TEMPLATE[jenis]
  const kolom = KOLOM_TEMPLATE[jenis]
  lembarPetunjuk(wb, jenis)

  const ws = wb.addWorksheet(NAMA_LEMBAR[jenis], { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: CETAK, properties: { defaultRowHeight: 20, tabColor: { argb: WARNA.wajib } } })
  siapkanLembarImpor(ws, jenis)

  const ct = wb.addWorksheet('Contoh', { views: [{ state: 'frozen', ySplit: 2 }], pageSetup: { ...CETAK, printTitlesRow: '1:2' }, properties: { defaultRowHeight: 20, tabColor: { argb: WARNA.opsional } } })
  ct.columns = kolom.map((k) => ({ width: t.kolom[k].lebar, style: gayaKolom(t.kolom[k]) }))
  const ket = ct.addRow([`Contoh pengisian. Lembar ini tidak ikut diimpor; isian Anda ditulis di lembar "${NAMA_LEMBAR[jenis]}".`])
  ct.mergeCells(1, 1, 1, kolom.length)
  ket.height = 24
  ket.getCell(1).style = { font: { ...HURUF, italic: true, color: { argb: WARNA.redup } }, alignment: { vertical: 'middle', horizontal: 'left' } }
  kepalaTabel(ct.addRow([...kolom]), (i) => t.kolom[kolom[i - 1]].wajib)
  for (const c of t.contoh) ct.addRow(c)

  // Daftar dari web: kode yang tidak ada di daftar ditolak saat diketik; kategori boleh baru.
  const cekAcuan: Record<string, ExcelJS.DataValidation> = {}
  if (jenis !== 'SUMBER_DAYA' && acuan.kode?.length) {
    const nama = LEMBAR_KODE[jenis]
    const unik = [...new Map(acuan.kode.map((k) => [k.kode, k])).values()]
    cekAcuan[jenis === 'AHSP' ? 'Kode Harga Dasar' : 'Kode Analisa'] = {
      ...lembarAcuan(wb, nama, [['Kode', { lebar: 18, format: '@' }], ['Uraian', { lebar: 70, rata: 'left' }], ['Satuan', { lebar: 12 }]], unik.map((k) => [k.kode, k.uraian, k.satuan])),
      showErrorMessage: true, errorStyle: 'warning', errorTitle: 'Kode tidak ada', error: `Kode ini tidak ada di lembar "${nama}", jadi akan ditolak saat impor kecuali sudah ditambahkan di web.`,
    }
  }
  if (jenis === 'SUMBER_DAYA') {
    const bawaan = (['upah', 'bahan', 'alat'] as const).map((j) => kategoriTampil({ jenis: j, kategori: null, nama: '' }))
    const semua = [...new Set(acuan.kategori?.length ? acuan.kategori : bawaan)].sort((a, b) => a.localeCompare(b, 'id'))
    cekAcuan.Kategori = { ...lembarAcuan(wb, LEMBAR_KATEGORI, [['Kategori', { lebar: 40, rata: 'left' }]], semua.map((k) => [k])), showErrorMessage: false }
  }

  // Rentang langsung (bukan per sel) supaya file kecil dan lembar tetap tanpa baris kosong.
  // `dataValidations` ada di ExcelJS 4.4 tetapi belum ada di tipe-nya.
  const dv = (ws as unknown as { dataValidations: { add: (alamat: string, v: ExcelJS.DataValidation) => void } }).dataValidations
  kolom.forEach((k, i) => {
    const huruf = String.fromCharCode(65 + i)
    // Klik judul kolom = keterangannya muncul
    dv.add(`${huruf}1`, { type: 'any', formulae: [], showInputMessage: true, promptTitle: k.slice(0, 32), prompt: `${t.kolom[k].wajib ? 'Wajib. ' : 'Boleh kosong. '}${t.kolom[k].isi}`.slice(0, 255) } as unknown as ExcelJS.DataValidation)
    const v = cekAcuan[k] ?? t.kolom[k].cek
    if (v) dv.add(`${huruf}2:${huruf}${BARIS_AKHIR}`, v)
  })

  // File langsung terbuka di lembar isian.
  wb.views = [{ x: 0, y: 0, width: 24000, height: 14000, firstSheet: 0, activeTab: 1, visibility: 'visible' }]
}
