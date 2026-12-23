// Template Excel RAB yang rapi: lembar Petunjuk (cara isi, arti kolom, pilihan), lembar RAB kosong dengan judul kolom
// beku + catatan, lebar kolom pas, dan dropdown Kategori/Satuan, lalu lembar Contoh berjenjang. Baris contoh sengaja
// tidak ditaruh di lembar RAB supaya tidak ikut terimpor.
import type ExcelJS from 'exceljs'
import { KOLOM_TEMPLATE } from './excel-core'
import { DAFTAR_SATUAN } from './satuan-core'

type Kolom = (typeof KOLOM_TEMPLATE.RAB)[number]

const KATEGORI = ['Persiapan', 'Bangun baru', 'Rehabilitasi', 'Perabot']
const BARIS_ISIAN = 300
const ABU = 'FFE5E7EB'

const KET: Record<Kolom, { wajib: boolean; isi: string; lebar: number }> = {
  Kategori: { wajib: true, isi: 'Pilih: Persiapan, Bangun baru, Rehabilitasi, atau Perabot.', lebar: 15 },
  Ruang: { wajib: true, isi: 'Nama ruang/bangunan, mis. Ruang Kelas 1. Baris dengan Kategori dan Ruang sama masuk ke ruang yang sama.', lebar: 22 },
  'Jumlah Ruang': { wajib: true, isi: 'Banyaknya ruang/unit, bilangan bulat (mis. 2). Sama untuk semua baris ruang itu.', lebar: 12 },
  'Satuan Ruang': { wajib: true, isi: 'Pilih: Ruang, Unit, Bangunan, Paket, Lokasi, atau Ls.', lebar: 13 },
  Judul: { wajib: false, isi: 'Kelompok pekerjaan (I, II, …), mis. Pekerjaan beton. Kosong = ditebak dari uraian.', lebar: 22 },
  'Sub Judul': { wajib: false, isi: 'Bagian dari judul (a, b, …), mis. Sloof. Hanya diisi kalau Judul diisi.', lebar: 18 },
  'Kode Analisa': { wajib: false, isi: 'Kode dari halaman Analisa (mis. A.4.4.1). Harga satuan ikut analisa. Boleh kosong, dipilih di web nanti.', lebar: 15 },
  'Uraian Pekerjaan': { wajib: true, isi: 'Nama pekerjaan, bebas (tidak harus sama dengan nama analisa).', lebar: 40 },
  Satuan: { wajib: true, isi: 'Pilih dari daftar (m1, m2, m3, bh, titik, ls, …) atau ketik satuan lain.', lebar: 9 },
  Volume: { wajib: true, isi: 'Angka; desimal pakai koma, mis. 12,5.', lebar: 10 },
  'Harga Satuan': { wajib: false, isi: 'Harga sementara untuk pekerjaan tanpa Kode Analisa, tanpa titik (mis. 1200000). Analisanya tetap dipilih di web.', lebar: 16 },
}

const CONTOH: Record<Kolom, string | number>[] = [
  { Kategori: 'Rehabilitasi', Ruang: 'Ruang Kelas 1', 'Jumlah Ruang': 1, 'Satuan Ruang': 'Ruang', Judul: 'Pekerjaan persiapan', 'Sub Judul': '', 'Kode Analisa': '', 'Uraian Pekerjaan': 'Pembersihan lokasi', Satuan: 'ls', Volume: 1, 'Harga Satuan': 750000 },
  { Kategori: 'Rehabilitasi', Ruang: 'Ruang Kelas 1', 'Jumlah Ruang': 1, 'Satuan Ruang': 'Ruang', Judul: 'Pekerjaan beton', 'Sub Judul': 'Sloof', 'Kode Analisa': 'A.4.1.1.7', 'Uraian Pekerjaan': 'Beton sloof 15/20', Satuan: 'm3', Volume: 0.8, 'Harga Satuan': '' },
  { Kategori: 'Rehabilitasi', Ruang: 'Ruang Kelas 1', 'Jumlah Ruang': 1, 'Satuan Ruang': 'Ruang', Judul: 'Pekerjaan beton', 'Sub Judul': 'Kolom', 'Kode Analisa': 'A.4.1.1.7', 'Uraian Pekerjaan': 'Beton kolom praktis 15/15', Satuan: 'm3', Volume: 0.45, 'Harga Satuan': '' },
  { Kategori: 'Bangun baru', Ruang: 'Toilet', 'Jumlah Ruang': 1, 'Satuan Ruang': 'Unit', Judul: 'Pekerjaan sanitasi', 'Sub Judul': '', 'Kode Analisa': '', 'Uraian Pekerjaan': 'Pasang kloset duduk', Satuan: 'bh', Volume: 2, 'Harga Satuan': 1850000 },
]

const daftar = (xs: readonly string[]) => `"${xs.join(',')}"`

export function isiTemplateRab(wb: ExcelJS.Workbook): void {
  const kolom = KOLOM_TEMPLATE.RAB
  const tebal = (r: ExcelJS.Row) => { r.font = { bold: true }; r.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ABU } } }) }

  // ---------- Petunjuk ----------
  const cetak = { paperSize: 9, orientation: 'landscape' as const, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  const pt = wb.addWorksheet('Petunjuk', { pageSetup: cetak })
  pt.columns = [{ width: 4 }, { width: 22 }, { width: 14 }, { width: 95 }]
  pt.addRow(['', 'Cara mengisi template RAB']).font = { bold: true, size: 14 }
  pt.addRow([])
  ;[
    'Isi di lembar "RAB". Satu baris = satu item pekerjaan. Jangan ubah atau hapus judul kolom di baris 1.',
    'Kategori + Ruang menentukan ruang/bangunan. Semua item satu ruang memakai Kategori, Ruang, Jumlah Ruang, dan Satuan Ruang yang sama.',
    'Judul dan Sub Judul boleh kosong. Kalau diisi, RAB tersusun berjenjang: Judul (I, II) → Sub Judul (a, b) → item (1, 2).',
    'Isi Kode Analisa kalau sudah tahu. Kalau kosong, analisanya dipilih di web setelah impor. Jangan isi Kode Analisa dan Harga Satuan sekaligus.',
    'Uraian Pekerjaan bebas. Satuan dan Volume wajib. Desimal pakai koma, mis. 12,5.',
    'Lihat lembar "Contoh" untuk contoh pengisian berjenjang.',
    'Simpan file, lalu di aplikasi buka halaman RAB proyek → "Impor Excel" → "Pilih file Excel". Baris yang salah ditunjukkan nomornya.',
  ].forEach((t, i) => {
    const r = pt.addRow([`${i + 1}.`, t])
    pt.mergeCells(r.number, 2, r.number, 4)
    r.getCell(2).alignment = { wrapText: true, vertical: 'top' }
    r.height = 20
  })
  pt.addRow([])
  tebal(pt.addRow(['', 'Kolom', 'Wajib', 'Isi']))
  for (const k of kolom) {
    const r = pt.addRow(['', k, KET[k].wajib ? 'Ya' : 'Boleh kosong', KET[k].isi])
    r.alignment = { vertical: 'top' }
    r.getCell(4).alignment = { wrapText: true, vertical: 'top' }
    if (KET[k].isi.length > 95) r.height = 30
  }
  pt.addRow([])
  pt.addRow(['', 'Pilihan Kategori', '', KATEGORI.join(', ')]).getCell(2).font = { bold: true }
  pt.addRow(['', 'Pilihan Satuan Ruang', '', DAFTAR_SATUAN.menu.join(', ')]).getCell(2).font = { bold: true }
  pt.addRow(['', 'Pilihan Satuan', '', `${DAFTAR_SATUAN.pekerjaan.join(', ')} (atau ketik satuan lain)`]).getCell(2).font = { bold: true }

  // ---------- RAB (diisi) ----------
  const ws = wb.addWorksheet('RAB', { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: cetak })
  ws.columns = kolom.map((k) => ({ width: KET[k].lebar }))
  const kepala = ws.addRow([...kolom])
  tebal(kepala)
  kepala.alignment = { wrapText: true, vertical: 'middle' }
  kepala.height = 30
  ws.getColumn(kolom.indexOf('Harga Satuan') + 1).numFmt = '#,##0'
  kolom.forEach((k, i) => { kepala.getCell(i + 1).note = `${KET[k].wajib ? 'Wajib. ' : 'Boleh kosong. '}${KET[k].isi}` })

  // ---------- Contoh (bentuk sama dengan lembar RAB, bisa disalin) ----------
  const ct = wb.addWorksheet('Contoh', { views: [{ state: 'frozen', ySplit: 2 }], pageSetup: cetak })
  ct.columns = kolom.map((k) => ({ width: KET[k].lebar }))
  ct.addRow(['Contoh pengisian (jangan diimpor; salin barisnya ke lembar RAB bila perlu)']).font = { bold: true, size: 12 }
  const kepalaContoh = ct.addRow([...kolom])
  tebal(kepalaContoh)
  kepalaContoh.alignment = { wrapText: true, vertical: 'middle' }
  kepalaContoh.height = 30
  for (const c of CONTOH) ct.addRow(kolom.map((k) => c[k]))
  ct.getColumn(kolom.indexOf('Harga Satuan') + 1).numFmt = '#,##0'
  ct.getColumn(kolom.indexOf('Volume') + 1).numFmt = '#,##0.####'

  const huruf = (k: Kolom) => String.fromCharCode(65 + kolom.indexOf(k))
  const validasi: Partial<Record<Kolom, ExcelJS.DataValidation>> = {
    Kategori: { type: 'list', allowBlank: true, formulae: [daftar(KATEGORI)], showErrorMessage: true, errorTitle: 'Kategori', error: `Pilih: ${KATEGORI.join(', ')}` },
    'Satuan Ruang': { type: 'list', allowBlank: true, formulae: [daftar(DAFTAR_SATUAN.menu)], showErrorMessage: false },
    'Jumlah Ruang': { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [1], showErrorMessage: true, error: 'Bilangan bulat, minimal 1' },
    Satuan: { type: 'list', allowBlank: true, formulae: [daftar(DAFTAR_SATUAN.pekerjaan)], showErrorMessage: false },
    Volume: { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, error: 'Volume berupa angka, minimal 0' },
    'Harga Satuan': { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, error: 'Harga berupa angka rupiah' },
  }
  // Validasi per sel tanpa membuat baris (lembar tetap 1 baris); ExcelJS meringkasnya jadi rentang saat menulis.
  // `dataValidations` ada di ExcelJS 4.4 tetapi belum ada di tipe-nya.
  const dv = (ws as unknown as { dataValidations: { add: (alamat: string, v: ExcelJS.DataValidation) => void } }).dataValidations
  for (const [k, v] of Object.entries(validasi) as [Kolom, ExcelJS.DataValidation][]) {
    for (let r = 2; r <= BARIS_ISIAN + 1; r++) dv.add(`${huruf(k)}${r}`, v)
  }
}
