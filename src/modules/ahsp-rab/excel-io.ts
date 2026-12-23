// Baca/tulis file .xlsx (ExcelJS). Logika format ada di excel-core.ts.
import type ExcelJS from 'exceljs'
import { satuanTampil } from '../../lib/format'
import { KOLOM_TEMPLATE } from './excel-core'
import type { DataRab } from './api-rab'
import { hitungRab } from './ahsp-core'
import { keTeksDb } from './desimal'
import { keBarisRab } from './rab-data'
import { susunBerjenjang } from './rab-tabel-core'
import { isiTemplateRab } from './template-rab'
import { analisaTerpakai, HURUF_JENIS, LABEL_JENIS_ANALISA } from './analisa-core'
import { jumlahMinggu, kurvaRencana } from '../pengawasan/progres-core'
import { porsiMingguan, type JadwalBentuk } from '../pengawasan/jadwal-core'

// ExcelJS besar (±1 MB): dimuat hanya saat dibutuhkan agar aplikasi cepat terbuka di HP
const muatExcel = async () => (await import('exceljs')).default

function nilaiSel(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null
  if (typeof v === 'object') {
    if (v instanceof Date) return v.toISOString().slice(0, 10)
    if ('result' in v) return (v as ExcelJS.CellFormulaValue).result ?? null
    if ('richText' in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join('')
    if ('text' in v) return (v as ExcelJS.CellHyperlinkValue).text
  }
  return v
}

function barisSheet(ws: ExcelJS.Worksheet): unknown[][] {
  const rows: unknown[][] = []
  ws.eachRow({ includeEmpty: true }, (row, no) => { rows[no - 1] = (row.values as ExcelJS.CellValue[]).slice(1).map(nilaiSel) })
  return Array.from(rows, (r) => r ?? [])
}

/** Impor pintar: sheet pertama yang punya kepala tabel RAB (menurut `cocok`); bila tak ada, sheet pertama. */
export async function bacaSheetPintar(file: File | Blob, cocok: (rows: unknown[][]) => boolean): Promise<unknown[][]> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  if (!wb.worksheets.length) throw new Error('File tidak berisi sheet')
  for (const ws of wb.worksheets) { const r = barisSheet(ws); if (cocok(r)) return r }
  return barisSheet(wb.worksheets[0])
}

/** Semua sheet (nilai; rumus hanya untuk sheet rekap) — untuk impor workbook RAB tim. */
export async function bacaWorkbook(file: File | Blob): Promise<{ nama: string; rows: unknown[][]; rumus?: (string | null)[][] }[]> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  return wb.worksheets.map((ws) => {
    const rows = barisSheet(ws)
    if (!/rekap|recap/i.test(ws.name)) return { nama: ws.name, rows }
    const rumus: (string | null)[][] = []
    ws.eachRow((row, no) => {
      rumus[no - 1] = (row.values as ExcelJS.CellValue[]).slice(1).map((v) => (v && typeof v === 'object' && 'formula' in v ? `=${(v as ExcelJS.CellFormulaValue).formula}` : null))
    })
    return { nama: ws.name, rows, rumus: Array.from(rumus, (r) => r ?? []) }
  })
}

/** Baris sheet sebagai array nilai (baris 1 = judul). */
export async function bacaSheet(file: File | Blob, namaSheet: string): Promise<unknown[][]> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const ws = wb.worksheets.find((w) => w.name.trim().toLowerCase() === namaSheet.toLowerCase()) ?? (wb.worksheets.length === 1 ? wb.worksheets[0] : undefined)
  if (!ws) throw new Error(`Sheet ${namaSheet} tidak ditemukan`)
  const rows: unknown[][] = []
  ws.eachRow({ includeEmpty: true }, (row, no) => {
    const vals = (row.values as ExcelJS.CellValue[]).slice(1).map(nilaiSel)
    rows[no - 1] = vals
  })
  return Array.from(rows, (r) => r ?? [])
}

export function unduhBuffer(buf: ArrayBuffer, namaFile: string): void {
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = namaFile
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const CONTOH: Record<keyof typeof KOLOM_TEMPLATE, unknown[]> = {
  SUMBER_DAYA: ['M.01', 'Semen Portland', 'bahan', 'kg', 1300],
  AHSP: ['A.4.4.1', 'Pasangan dinding bata merah 1:4', 'm2', 'M.01', 11.5],
  RAB: [],
}

export async function templateXlsx(jenis: keyof typeof KOLOM_TEMPLATE): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  if (jenis === 'RAB') {
    isiTemplateRab(wb)
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer
  }
  const ws = wb.addWorksheet(jenis)
  ws.addRow([...KOLOM_TEMPLATE[jenis]])
  ws.addRow(CONTOH[jenis])
  ws.getRow(1).font = { bold: true }
  ws.columns.forEach((c) => (c.width = 20))
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}

export async function unduhTemplate(jenis: keyof typeof KOLOM_TEMPLATE): Promise<void> {
  unduhBuffer(await templateXlsx(jenis), `Template ${jenis.replace('_', ' ')}.xlsx`)
}

const LABEL_KAT: Record<string, string> = { persiapan: 'Persiapan', bangun_baru: 'Bangun baru', rehabilitasi: 'Rehabilitasi', perabot: 'Perabot' }
const JENIS_TEMPLATE: Record<string, string> = { bahan: 'Bahan', upah: 'Upah', alat: 'Alat' }

export interface EksporRabTambahan {
  /** ahsp_id → kode AHSP (judul & Daftar Analisa) */
  kodeAhsp?: Map<string, string>
  jadwal?: ({ rab_item_id: string } & JadwalBentuk)[]
  tanggalMulai?: string | null
  durasiHari?: number | null
}

/** Rupiah lengkap dua desimal; pemisah mengikuti bahasa Excel pemakai (72.500,00). */
const FORMAT_RP = '#,##0.00'
/** Rata kolom lembar ekspor: semua tengah kecuali kolom kiri (uraian) dan kanan (jumlah/harga dasar). */
function rataKolom(w: ExcelJS.Worksheet, dari: number, kiri: number[], kanan: number[]) {
  for (let n = dari; n <= w.rowCount; n++) w.getRow(n).eachCell({ includeEmpty: true }, (c, k) => {
    c.alignment = { ...c.alignment, vertical: 'middle', horizontal: kiri.includes(k) ? 'left' : kanan.includes(k) ? 'right' : 'center', wrapText: kiri.includes(k) }
  })
}

const huruf = (i: number) => String.fromCharCode(65 + (i % 26))
const des = (d: bigint) => Number(d) / 1e6

/**
 * Ekspor RAB lengkap untuk perencana: Rekap, RAB berjenjang (harga satuan tertaut ke lembar Analisa),
 * Analisa (yang terpakai saja), Kurva S rencana, Harga Dasar & Daftar Analisa (format template impor pustaka).
 * Jumlah = ROUND(Volume×Harga,0), subtotal & total memakai SUM; nilai hasil ikut ditulis. A4 landscape.
 */
export async function tulisRabXlsx(data: DataRab, x: EksporRabTambahan = {}): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const baris = keBarisRab(data.item, data.komponen)
  const hasil = hitungRab(baris)
  const hasilPer = new Map(hasil.baris.map((h) => [h.id, h]))
  const barisPer = new Map(baris.map((b) => [b.id, b]))
  const hierarki = susunBerjenjang(data.menu, data.item)
  const analisa = analisaTerpakai(data.item, data.komponen)
  const wb = new Excel.Workbook()
  const halaman = { paperSize: 9, orientation: 'landscape' as const, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  const wsRekap = wb.addWorksheet('Rekap', { pageSetup: { ...halaman, orientation: 'portrait' } })
  const ws = wb.addWorksheet('RAB', { pageSetup: halaman })
  const wsAn = wb.addWorksheet('Analisa', { pageSetup: { ...halaman, orientation: 'portrait' } })
  const wsKs = wb.addWorksheet('Kurva S', { pageSetup: halaman })
  const wsHs = wb.addWorksheet('Harga Dasar')
  const wsDb = wb.addWorksheet('Daftar Analisa')
  const judul = (w: ExcelJS.Worksheet, t: string) => {
    w.addRow([t]).font = { bold: true, size: 13 }
    w.addRow([data.proyek.nama_sekolah])
    if (data.proyek.status_rab === 'draf') w.addRow(['DRAF']).font = { bold: true }
    w.addRow([])
  }

  // ---------- Analisa (diisi dulu supaya RAB bisa menaut ke sel harga satuannya) ----------
  wsAn.columns = [{ width: 5 }, { width: 40 }, { width: 14 }, { width: 8 }, { width: 11 }, { width: 15 }, { width: 16 }]
  judul(wsAn, 'ANALISA HARGA SATUAN PEKERJAAN')
  const selHarga = new Map<string, { alamat: string; nilai: number }>()
  for (const a of analisa) {
    const kode = x.kodeAhsp?.get(a.ahsp_id)
    wsAn.addRow(['', `${kode ? `[${kode}] - ` : ''}${a.uraian} (${satuanTampil(a.satuan)})`]).font = { bold: true }
    wsAn.addRow(['No', 'Uraian', 'Kode', 'Satuan', 'Koefisien', 'Harga Dasar (Rp)', 'Jumlah Harga (Rp)']).font = { bold: true }
    let awal = 0
    for (const k of a.kelompok) {
      wsAn.addRow([HURUF_JENIS[k.jenis], LABEL_JENIS_ANALISA[k.jenis]]).font = { italic: true, bold: true }
      const mulai = wsAn.rowCount + 1
      k.baris.forEach((b, i) => {
        const r = wsAn.addRow([i + 1, b.nama, b.kode, satuanTampil(b.satuan), des(b.koefisien), b.harga === null ? null : Number(b.harga), null])
        if (!awal) awal = r.number
        r.getCell(5).numFmt = '0.000###'
        r.getCell(7).value = b.jumlah === null ? null : { formula: `ROUND(E${r.number}*F${r.number},0)`, result: Number(b.jumlah) }
      })
      const sub = wsAn.addRow(['', `Jumlah ${LABEL_JENIS_ANALISA[k.jenis].toLowerCase()}`, null, null, null, null, { formula: `SUM(G${mulai}:G${wsAn.rowCount})`, result: Number(k.subtotal) }])
      sub.font = { bold: true }
    }
    const akhir = wsAn.rowCount
    const lengkap = a.hargaSatuan !== null
    // D = Σ koefisien × harga (tepat), E = D × O&P, F = ROUND(D + E)
    const rD = wsAn.addRow(['D', 'Jumlah harga tenaga, material dan peralatan (A + B + C)', null, null, null, null,
      !lengkap ? 'Harga belum ada' : awal ? { formula: `SUMPRODUCT(E${awal}:E${akhir},F${awal}:F${akhir})`, result: Number(a.jumlahD) } : Number(a.jumlahD)])
    rD.font = { bold: true }
    const rE = wsAn.addRow(['E', `Overhead dan keuntungan (${String(a.overhead).replace('.', ',')}%)`, null, null, a.overhead / 100, null,
      !lengkap ? null : { formula: `G${rD.number}*E${wsAn.rowCount + 1}`, result: Number(a.nilaiE) }])
    rE.getCell(5).numFmt = '0.##%'
    const hs = wsAn.addRow(['F', 'Harga satuan pekerjaan (D + E)', null, null, null, null,
      !lengkap ? 'Harga belum ada' : { formula: `ROUND(G${rD.number}+G${rE.number},0)`, result: Number(a.hargaSatuan) }])
    hs.font = { bold: true }
    if (a.hargaSatuan !== null) for (const id of a.itemIds) selHarga.set(id, { alamat: `Analisa!G${hs.number}`, nilai: Number(a.hargaSatuan) })
    wsAn.addRow([])
  }
  wsAn.getColumn(6).numFmt = FORMAT_RP
  wsAn.getColumn(7).numFmt = FORMAT_RP

  // ---------- RAB berjenjang ----------
  ws.columns = [{ width: 6 }, { width: 50 }, { width: 12 }, { width: 10 }, { width: 18 }, { width: 20 }]
  judul(ws, 'RENCANA ANGGARAN BIAYA')
  ws.addRow(['No', 'Uraian Pekerjaan', 'Satuan', 'Volume', 'Harga Satuan (Rp)', 'Jumlah Harga (Rp)']).font = { bold: true }
  const subtotalSel: { menuId: string; sel: string }[] = []
  hierarki.forEach((h, mi) => {
    ws.addRow([huruf(mi), `${LABEL_KAT[h.menu.kategori]} · ${h.menu.nama} (${h.menu.jumlah} ${h.menu.satuan})`]).font = { bold: true }
    const awal = ws.rowCount + 1
    for (const g of h.grup) {
      for (const k of g.kepala) {
        const r = ws.addRow([k.nomor, k.tingkat > 1 ? `${'  '.repeat(k.tingkat - 1)}${k.nama}`.trimStart() : k.nama])
        r.font = { bold: k.tingkat < 3, italic: true }
        if (k.tingkat > 1) r.getCell(2).alignment = { indent: k.tingkat - 1 }
      }
      g.item.forEach((it, n) => {
        const b = barisPer.get(it.id)!
        const hh = hasilPer.get(it.id)!
        const vol = Number(keTeksDb(b.volume))
        const tautan = selHarga.get(it.id)
        const r = ws.addRow([n + 1, b.uraian, satuanTampil(b.satuan), vol, null, null])
        r.getCell(4).numFmt = '#,##0.00####'
        r.getCell(5).value = hh.hargaSatuan === null ? 'Harga belum ada'
          : tautan && it.harga_manual === null ? { formula: tautan.alamat, result: tautan.nilai } : Number(hh.hargaSatuan)
        r.getCell(6).value = hh.hargaSatuan === null ? null : { formula: `ROUND(D${r.number}*E${r.number},0)`, result: Number(hh.jumlah ?? 0n) }
      })
    }
    const akhir = ws.rowCount
    const sub = ws.addRow(['', `Subtotal ${h.menu.nama}`, null, null, null, null])
    sub.getCell(6).value = akhir >= awal
      ? { formula: `SUM(F${awal}:F${akhir})`, result: Number(hasil.perMenu[h.menu.id] ?? 0n) }
      : { formula: '0', result: 0 }
    sub.font = { bold: true }
    subtotalSel.push({ menuId: h.menu.id, sel: `F${sub.number}` })
  })
  const tot = ws.addRow(['', 'TOTAL', null, null, null, null])
  tot.getCell(6).value = { formula: subtotalSel.length ? `SUM(${subtotalSel.map((s) => s.sel).join(',')})` : '0', result: Number(hasil.total) }
  tot.font = { bold: true }
  if (!hasil.lengkap) ws.addRow(['', 'Catatan: sebagian harga dasar belum ada, total belum lengkap.']).font = { italic: true }
  ws.getColumn(5).numFmt = FORMAT_RP
  ws.getColumn(6).numFmt = FORMAT_RP

  // ---------- Rekap ----------
  wsRekap.columns = [{ width: 6 }, { width: 55 }, { width: 20 }]
  judul(wsRekap, 'REKAPITULASI RENCANA ANGGARAN BIAYA')
  wsRekap.addRow(['No', 'Uraian Pekerjaan', 'Jumlah Harga (Rp)']).font = { bold: true }
  const awalRekap = wsRekap.rowCount + 1
  hierarki.forEach((h, mi) => {
    const sel = subtotalSel.find((s) => s.menuId === h.menu.id)!.sel
    wsRekap.addRow([huruf(mi), `${LABEL_KAT[h.menu.kategori]} · ${h.menu.nama} (${h.menu.jumlah} ${h.menu.satuan})`,
      { formula: `RAB!${sel}`, result: Number(hasil.perMenu[h.menu.id] ?? 0n) }])
  })
  const totRekap = wsRekap.addRow(['', 'TOTAL', { formula: hierarki.length ? `SUM(C${awalRekap}:C${wsRekap.rowCount})` : '0', result: Number(hasil.total) }])
  totRekap.font = { bold: true }
  wsRekap.getColumn(3).numFmt = FORMAT_RP

  // ---------- Kurva S rencana ----------
  const jadwal = x.jadwal ?? []
  const nMinggu = Math.max(jumlahMinggu(x.durasiHari ?? 120), ...jadwal.map((j) => j.minggu_selesai))
  wsKs.addRow(['KURVA S RENCANA']).font = { bold: true, size: 13 }
  wsKs.addRow([data.proyek.nama_sekolah + (x.tanggalMulai ? ` · mulai ${x.tanggalMulai}` : '')])
  wsKs.addRow([])
  if (!jadwal.length) wsKs.addRow(['', 'Isi jadwal pekerjaan (halaman Kurva S) supaya kurva S rencana terbentuk.']).font = { italic: true }
  const kepalaKs = wsKs.addRow(['No', 'Uraian Pekerjaan', 'Jumlah Harga (Rp)', 'Bobot (%)', ...Array.from({ length: nMinggu }, (_, i) => `M${i + 1}`)])
  kepalaKs.font = { bold: true }
  wsKs.columns = [{ width: 5 }, { width: 44 }, { width: 15 }, { width: 10 }, ...Array.from({ length: nMinggu }, () => ({ width: 7 }))]
  const awalKs = wsKs.rowCount + 1
  const jadwalPer = new Map(jadwal.map((j) => [j.rab_item_id, j]))
  let no = 0
  for (const h of hierarki) for (const g of h.grup) for (const it of g.item) {
    const hh = hasilPer.get(it.id)!
    const bobot = des(hasil.bobot[it.id] ?? 0n)
    const j = jadwalPer.get(it.id)
    const porsi = j ? porsiMingguan(j) : new Map<number, number>()
    const r = wsKs.addRow([++no, it.uraian, Number(hh.jumlah ?? 0n), Math.round(bobot * 10000) / 10000,
      ...Array.from({ length: nMinggu }, (_, m) => (porsi.has(m + 1) ? Math.round(bobot * porsi.get(m + 1)! * 10000) / 10000 : null))])
    r.getCell(3).numFmt = FORMAT_RP
  }
  const akhirKs = wsKs.rowCount
  const kolom = (i: number) => { let s = ''; let n = i; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) } return s }
  const rencana = kurvaRencana(data.item.map((i) => ({ id: i.id, bobot: des(hasil.bobot[i.id] ?? 0n) })), jadwal, nMinggu)
  const mingguan = wsKs.addRow(['', 'Rencana mingguan (%)', null, null])
  const kumulatif = wsKs.addRow(['', 'Rencana kumulatif (%)', null, null])
  for (let m = 0; m < nMinggu; m++) {
    const c = kolom(5 + m)
    mingguan.getCell(5 + m).value = { formula: akhirKs >= awalKs ? `SUM(${c}${awalKs}:${c}${akhirKs})` : '0', result: Math.round((rencana[m] - (m ? rencana[m - 1] : 0)) * 100) / 100 }
    kumulatif.getCell(5 + m).value = { formula: m ? `${kolom(4 + m)}${kumulatif.number}+${c}${mingguan.number}` : `${c}${mingguan.number}`, result: rencana[m] }
  }
  for (const r of [mingguan, kumulatif]) { r.font = { bold: true }; for (let m = 0; m < nMinggu; m++) r.getCell(5 + m).numFmt = '0.00' }

  // ---------- Harga Dasar & Daftar Analisa (format template impor pustaka) ----------
  wsHs.columns = [{ width: 14 }, { width: 40 }, { width: 10 }, { width: 10 }, { width: 16 }]
  wsHs.addRow([...KOLOM_TEMPLATE.SUMBER_DAYA]).font = { bold: true }
  const sd = new Map<string, { nama: string; jenis: string; satuan: string; harga: number | null }>()
  for (const k of data.komponen) if (!sd.has(k.kode)) sd.set(k.kode, { nama: k.nama, jenis: k.jenis, satuan: k.satuan, harga: k.harga === null ? null : Number(k.harga) })
  for (const [kode, v] of [...sd].sort((a, b) => a[0].localeCompare(b[0]))) wsHs.addRow([kode, v.nama, JENIS_TEMPLATE[v.jenis] ?? v.jenis, v.satuan, v.harga])
  wsHs.getColumn(5).numFmt = FORMAT_RP
  wsDb.columns = [{ width: 16 }, { width: 44 }, { width: 8 }, { width: 16 }, { width: 11 }]
  wsDb.addRow([...KOLOM_TEMPLATE.AHSP]).font = { bold: true }
  for (const a of analisa) {
    const kode = x.kodeAhsp?.get(a.ahsp_id) ?? a.ahsp_id.slice(0, 8)
    for (const k of a.kelompok) for (const b of k.baris) wsDb.addRow([kode, a.uraian, a.satuan, b.kode, des(b.koefisien)])
  }
  const awalTabel = data.proyek.status_rab === 'draf' ? 5 : 4
  rataKolom(wsRekap, awalTabel, [2], [3])
  rataKolom(ws, awalTabel, [2], [6])
  rataKolom(wsAn, awalTabel, [2], [6, 7])
  rataKolom(wsKs, 4, [2], [3])
  rataKolom(wsHs, 1, [2], [5])
  rataKolom(wsDb, 1, [2], [])
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
