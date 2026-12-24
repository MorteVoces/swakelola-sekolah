// Ekspor Excel dokumen administrasi sekolah (kuitansi, laporan pendahuluan, laporan kemajuan, BAST).
// Isi dari susun.ts, sama persis dengan versi cetak PDF. Foto disisipkan bila gambarnya tersedia (JPEG/PNG).
import type { Proyek } from '../../lib/db-types'
import { judulProgram } from '../dokumen/KopSekolah'
import type { DataKuitansi, susunBast, susunKemajuan, susunPendahuluan } from './susun'

type Workbook = import('exceljs').Workbook
type Worksheet = import('exceljs').Worksheet
export interface Gambar { buffer: ArrayBuffer; ext: 'jpeg' | 'png' }

const muatExcel = async () => (await import('exceljs')).default
const RP = '"Rp "#,##0'
const tebal = { bold: true }
const tulis = (ws: Worksheet, sel: string, nilai: string | number, gaya: { bold?: boolean; size?: number; underline?: boolean; italic?: boolean } = {}) => {
  const c = ws.getCell(sel)
  c.value = nilai
  if (Object.keys(gaya).length) c.font = gaya
  return c
}
const gabung = (ws: Worksheet, rentang: string, nilai: string | number, gaya?: Parameters<typeof tulis>[3], tengah = false) => {
  ws.mergeCells(rentang)
  const c = tulis(ws, rentang.split(':')[0], nilai, gaya)
  c.alignment = { wrapText: true, vertical: 'top', horizontal: tengah ? 'center' : 'left' }
  return c
}
const garis = { top: { style: 'thin' as const }, left: { style: 'thin' as const }, bottom: { style: 'thin' as const }, right: { style: 'thin' as const } }
const buffer = (wb: Workbook) => wb.xlsx.writeBuffer() as Promise<ArrayBuffer>
const namaLembar = (s: string) => s.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^'+|'+$/g, '').trim() || 'Lembar'
/** Nama lembar unik (Excel membandingkan tanpa beda huruf besar-kecil, maks 31 karakter, "History" dilarang). */
export function lembarUnik(dasar: string, dipakai: Set<string>): string {
  const b = namaLembar(dasar)
  for (let i = 1; ; i++) {
    const suf = i === 1 ? '' : ` (${i})`
    const nama = `${b.slice(0, 31 - suf.length).trim()}${suf}`
    const kunci = nama.toLowerCase()
    if (!dipakai.has(kunci) && kunci !== 'history') { dipakai.add(kunci); return nama }
  }
}

function sisipFoto(wb: Workbook, ws: Worksheet, g: Gambar | undefined, kolom: number, baris: number, lebar = 220, tinggi = 165) {
  if (!g) return
  const id = wb.addImage({ buffer: g.buffer, extension: g.ext })
  ws.addImage(id, { tl: { col: kolom, row: baris }, ext: { width: lebar, height: tinggi } })
}

// ---------- Kuitansi BOSP: satu lembar per kuitansi ----------
export async function kuitansiKeExcel(daftar: DataKuitansi[]): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const dipakai = new Set<string>()
  for (const k of daftar) {
    const nama = lembarUnik(k.nomorBuku, dipakai)
    const ws = wb.addWorksheet(nama, { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
    ws.columns = [{ width: 2 }, { width: 18 }, { width: 2 }, { width: 22 }, { width: 14 }, { width: 14 }, { width: 22 }]
    tulis(ws, 'E2', 'No. Buku'); tulis(ws, 'F2', ':'); tulis(ws, 'G2', k.nomorBuku)
    tulis(ws, 'E3', 'Kode Rekening'); tulis(ws, 'F3', ':'); tulis(ws, 'G3', k.kodeRekening)
    tulis(ws, 'E4', 'Kode Kegiatan'); tulis(ws, 'F4', ':'); tulis(ws, 'G4', k.kodeKegiatan)
    gabung(ws, 'B6:G6', k.judul, { bold: true, size: 14, underline: true }, true)
    const isian: [number, string, string | number][] = [[8, 'Sudah Terima dari', k.dari], [10, 'Banyaknya Uang', k.terbilang], [12, 'Untuk Pembayaran', k.untuk]]
    for (const [r, l, v] of isian) {
      tulis(ws, `B${r}`, l, { italic: true }); tulis(ws, `C${r}`, ':')
      const c = gabung(ws, `D${r}:G${r}`, v, r === 10 ? { bold: true, italic: true } : undefined)
      if (r === 10) c.border = garis
    }
    ws.getRow(12).height = 48
    tulis(ws, 'B14', 'Terbilang Rp', { italic: true }); tulis(ws, 'C14', ':')
    const n = tulis(ws, 'D14', k.nominal, { bold: true, size: 12 })
    n.numFmt = '#,##0'; n.border = garis; n.alignment = { horizontal: 'center' }
    gabung(ws, 'E16:G16', k.tempatTanggal, undefined, true)
    gabung(ws, 'B17:D17', 'Lunas Dibayar', tebal, true); gabung(ws, 'E17:G17', 'Yang Menerima', tebal, true)
    gabung(ws, 'B18:D18', k.dari, undefined, true); gabung(ws, 'E18:G18', k.penerima, undefined, true)
    gabung(ws, 'B22:D22', k.bendahara.nama, { bold: true, underline: true }, true); gabung(ws, 'E22:G22', k.wakil.nama, { bold: true, underline: true }, true)
    gabung(ws, 'B23:D23', k.bendahara.nip ? `NIP. ${k.bendahara.nip}` : '', undefined, true); gabung(ws, 'E23:G23', k.wakil.jabatan, undefined, true)
    gabung(ws, 'B25:G25', 'Mengetahui,', undefined, true)
    gabung(ws, 'B26:G26', k.mengetahui, undefined, true)
    gabung(ws, 'B30:G30', k.kepala.nama, { bold: true, underline: true }, true)
    gabung(ws, 'B31:G31', k.kepala.nip ? `NIP. ${k.kepala.nip}` : '', undefined, true)
  }
  return buffer(wb)
}

// ---------- Laporan Pendahuluan (versi sekolah) ----------
export async function pendahuluanKeExcel(d: ReturnType<typeof susunPendahuluan>, proyek: Proyek, foto: { menu: string; arah: number | null; gambar?: Gambar }[]): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const ws = wb.addWorksheet('Laporan Pendahuluan', { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ws.columns = [{ width: 6 }, { width: 38 }, { width: 10 }, { width: 10 }, { width: 18 }, { width: 18 }]
  let r = 1
  for (const j of judulProgram(proyek)) gabung(ws, `A${r}:F${r++}`, j, tebal, true)
  gabung(ws, `A${r}:F${r++}`, 'LAPORAN PENDAHULUAN (0%)', { bold: true, size: 13 }, true)
  r++
  for (const [l, v] of d.identitas) { tulis(ws, `A${r}`, l); tulis(ws, `C${r}`, ':'); tulis(ws, `D${r++}`, v) }
  r++
  tulis(ws, `A${r++}`, '1. Bantuan yang diterima sekolah adalah', tebal)
  const kepala = ws.getRow(r++)
  ;['No', 'Bantuan yang Diterima', 'Jumlah', 'Satuan', 'Nilai Rupiah', 'Keterangan'].forEach((t, i) => { const c = kepala.getCell(i + 1); c.value = t; c.font = tebal; c.border = garis })
  const awal = r
  for (const k of d.bantuan.kelompok) {
    const g = ws.getRow(r++); g.getCell(2).value = k.label; g.getCell(2).font = tebal
    for (let i = 1; i <= 6; i++) g.getCell(i).border = garis
    k.baris.forEach((b, i) => {
      const x = ws.getRow(r++)
      x.values = [i + 1, b.nama, b.jumlah, b.satuan, b.nilai, '']
      x.getCell(5).numFmt = RP
      for (let c = 1; c <= 6; c++) x.getCell(c).border = garis
    })
  }
  const akhir = r - 1
  const jml = ws.getRow(r++)
  jml.getCell(2).value = 'Jumlah'; jml.getCell(2).font = tebal
  jml.getCell(5).value = { formula: `SUM(E${awal}:E${akhir})`, result: d.bantuan.total }
  jml.getCell(5).numFmt = RP; jml.getCell(5).font = tebal
  for (let c = 1; c <= 6; c++) jml.getCell(c).border = garis
  r++
  d.isian.forEach(([l, v], i) => { tulis(ws, `A${r}`, `${i + 2}. ${l}`); tulis(ws, `D${r}`, ':'); tulis(ws, `E${r++}`, v) })
  r++
  for (const t of d.ttd) {
    tulis(ws, `A${r}`, 'Nama :'); tulis(ws, `B${r++}`, t.nama || '…………………………')
    tulis(ws, `A${r}`, 'Jabatan :'); tulis(ws, `B${r}`, t.jabatan); tulis(ws, `E${r}`, 'Tanda tangan'); tulis(ws, `F${r++}`, '…………………………')
    r++
  }
  const dok = wb.addWorksheet('Dokumentasi', { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  dok.columns = [{ width: 6 }, { width: 30 }, { width: 16 }, { width: 34 }]
  gabung(dok, 'A1:D1', `DOKUMENTASI LAPORAN PENDAHULUAN · ${proyek.nama_sekolah}`, tebal, true)
  const kp = dok.getRow(3)
  ;['No', 'Ketersediaan', 'Catatan', 'Foto Dokumentasi'].forEach((t, i) => { kp.getCell(i + 1).value = t; kp.getCell(i + 1).font = tebal; kp.getCell(i + 1).border = garis })
  foto.forEach((f, i) => {
    const row = dok.getRow(4 + i)
    row.values = [i + 1, f.menu, `Foto arah ${f.arah ?? '-'}`, f.gambar ? '' : '(foto belum ada)']
    row.height = f.gambar ? 128 : 18
    for (let c = 1; c <= 4; c++) row.getCell(c).border = garis
    sisipFoto(wb, dok, f.gambar, 3, 3 + i, 220, 165)
  })
  return buffer(wb)
}

// ---------- Laporan Kemajuan (pernyataan KS) ----------
export async function kemajuanKeExcel(d: ReturnType<typeof susunKemajuan>, proyek: Proyek, pasangan: { menu: string; nol?: Gambar; akhir?: Gambar }[]): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const ws = wb.addWorksheet('Laporan Kemajuan', { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ws.columns = [{ width: 4 }, { width: 14 }, { width: 3 }, { width: 60 }]
  let r = 1
  gabung(ws, `A${r}:D${r++}`, proyek.nama_sekolah.toUpperCase(), tebal, true)
  r++
  gabung(ws, `A${r}:D${r++}`, 'LAPORAN KEMAJUAN PENYELESAIAN PEKERJAAN', { bold: true, size: 13 }, true)
  gabung(ws, `A${r}:D${r++}`, `NOMOR ${d.nomor}`, undefined, true)
  r++
  gabung(ws, `A${r}:D${r}`, d.pembuka); ws.getRow(r++).height = 32
  for (const [l, v] of d.identitas) { tulis(ws, `B${r}`, l); tulis(ws, `C${r}`, ':'); tulis(ws, `D${r++}`, v) }
  gabung(ws, `A${r}:D${r++}`, 'Dengan ini menyatakan sebagai berikut:')
  d.pernyataan.forEach((p, i) => { tulis(ws, `A${r}`, `${i + 1}.`); gabung(ws, `B${r}:D${r}`, p); ws.getRow(r++).height = 62 })
  gabung(ws, `A${r}:D${r}`, d.penutup); ws.getRow(r++).height = 32
  r++
  tulis(ws, `D${r++}`, d.tempatTanggal)
  tulis(ws, `D${r++}`, d.jabatanTtd)
  r += 3
  tulis(ws, `D${r++}`, d.kepala.nama || '…………………………', { bold: true, underline: true })
  tulis(ws, `D${r++}`, `NIP. ${d.kepala.nip || '…………………………'}`)
  const f = wb.addWorksheet('Foto Kemajuan', { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  f.columns = [{ width: 34 }, { width: 34 }]
  gabung(f, 'A1:B1', 'FOTO-FOTO KEMAJUAN PEKERJAAN', tebal, true)
  let b = 2
  for (const p of pasangan) {
    const h = f.getRow(++b); h.getCell(1).value = p.menu; h.getCell(2).value = p.menu; h.font = tebal
    const k = f.getRow(++b); k.getCell(1).value = 'FOTO KONDISI 0%'; k.getCell(2).value = 'FOTO PROGRES ≥50%'
    const g = f.getRow(++b); g.height = 128
    sisipFoto(wb, f, p.nol, 0, b - 1)
    sisipFoto(wb, f, p.akhir, 1, b - 1)
  }
  return buffer(wb)
}

// ---------- BAST hasil pekerjaan ----------
export async function bastKeExcel(d: ReturnType<typeof susunBast>): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const ws = wb.addWorksheet('BAST', { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ws.columns = [{ width: 5 }, { width: 50 }, { width: 12 }, { width: 18 }, { width: 14 }]
  let r = 1
  gabung(ws, `A${r}:E${r++}`, d.judul, { bold: true, size: 13 }, true)
  gabung(ws, `A${r}:E${r++}`, `Nomor: ${d.nomor}`, undefined, true)
  r++
  gabung(ws, `A${r}:E${r}`, d.pembuka); ws.getRow(r++).height = 32
  for (const [no, p, peran] of [['1.', d.pihak1, 'PIHAK PERTAMA'], ['2.', d.pihak2, 'PIHAK KEDUA']] as const) {
    tulis(ws, `A${r}`, no)
    for (const [l, v] of [['Nama', p.nama], ['NIP', p.nip ?? ''], ['Jabatan', p.jabatan], ['Alamat', p.alamat]] as const) {
      if (!v && l !== 'Nama') continue
      tulis(ws, `B${r}`, `${l} : ${v || '…………………………'}`); r++
    }
    gabung(ws, `A${r}:E${r++}`, `Selanjutnya disebut ${peran}.`)
  }
  r++
  gabung(ws, `A${r}:E${r}`, d.dasar); ws.getRow(r++).height = 62
  const k = ws.getRow(r++)
  ;['No', 'Uraian pekerjaan', 'Progres fisik', 'Nilai akhir (Rp)', 'Kondisi'].forEach((t, i) => { k.getCell(i + 1).value = t; k.getCell(i + 1).font = tebal; k.getCell(i + 1).border = garis })
  const awal = r
  d.baris.forEach((b, i) => {
    const x = ws.getRow(r++)
    x.values = [i + 1, b.uraian, b.progres == null ? '' : b.progres / 100, b.nilai, b.kondisi]
    x.getCell(3).numFmt = '0.00%'; x.getCell(4).numFmt = '#,##0'
    for (let c = 1; c <= 5; c++) x.getCell(c).border = garis
  })
  // Dengan PPN: jumlah pekerjaan, PPN, dan pembulatan ditulis dulu; nilai akhir = penjumlahannya
  d.rincian.forEach((x, i) => {
    const b = ws.getRow(r++)
    b.getCell(2).value = x.label
    b.getCell(4).value = i === 0 ? { formula: `SUM(D${awal}:D${r - 2})`, result: x.nilai } : x.nilai
    b.getCell(4).numFmt = '#,##0'
    for (let c = 1; c <= 5; c++) b.getCell(c).border = garis
  })
  const j = ws.getRow(r++)
  j.getCell(2).value = d.rincian.length ? 'Nilai akhir' : 'Jumlah'; j.font = tebal
  j.getCell(4).value = { formula: `SUM(D${d.rincian.length ? r - 1 - d.rincian.length : awal}:D${r - 2})`, result: d.total }
  j.getCell(4).numFmt = '#,##0'
  for (let c = 1; c <= 5; c++) j.getCell(c).border = garis
  gabung(ws, `A${r}:E${r++}`, d.terbilang, { italic: true })
  r++
  for (const p of d.penutup) { gabung(ws, `A${r}:E${r}`, p); ws.getRow(r++).height = 32 }
  r++
  gabung(ws, `D${r}:E${r++}`, d.tempatTanggal, undefined, true)
  tulis(ws, `B${r}`, 'PIHAK PERTAMA', tebal); gabung(ws, `D${r}:E${r++}`, 'PIHAK KEDUA', tebal, true)
  r += 3
  tulis(ws, `B${r}`, d.pihak1.nama || '…………………………', { bold: true, underline: true }); gabung(ws, `D${r}:E${r++}`, d.pihak2.nama || '…………………………', { bold: true, underline: true }, true)
  tulis(ws, `B${r}`, d.pihak1.nip ? `NIP. ${d.pihak1.nip}` : ''); gabung(ws, `D${r}:E${r++}`, d.pihak2.nip ? `NIP. ${d.pihak2.nip}` : '', undefined, true)
  return buffer(wb)
}
