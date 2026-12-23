// @vitest-environment node
import ExcelJS from 'exceljs'
import { templateXlsx, tulisRabXlsx } from './excel-io'
import { KOLOM_TEMPLATE } from './excel-core'
import { dataRabContoh } from './rab-uji'
import type { DataRab } from './api-rab'

async function buka(buf: ArrayBuffer) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  return wb
}

test('template RAB berisi judul kolom KOLOM_TEMPLATE.RAB', async () => {
  const ws = (await buka(await templateXlsx('RAB'))).getWorksheet('RAB')!
  expect((ws.getRow(1).values as unknown[]).slice(1)).toEqual([...KOLOM_TEMPLATE.RAB])
})

test('template RAB rapi: lembar Petunjuk lebih dulu, judul kolom beku dengan catatan, dropdown Kategori & Satuan, contoh di lembar sendiri', async () => {
  const wb = await buka(await templateXlsx('RAB'))
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Petunjuk', 'RAB', 'Contoh'])
  const ws = wb.getWorksheet('RAB')!
  expect(ws.rowCount).toBe(1)
  expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
  const kol = (n: string) => KOLOM_TEMPLATE.RAB.indexOf(n as never) + 1
  expect(ws.getRow(1).getCell(kol('Kode Analisa')).note).toBeTruthy()
  const dv = (n: string) => ws.getCell(2, kol(n)).dataValidation
  expect(dv('Kategori')).toMatchObject({ type: 'list', formulae: ['"Persiapan,Bangun baru,Rehabilitasi,Perabot"'] })
  expect(dv('Satuan')).toMatchObject({ type: 'list' })
  expect(dv('Satuan Ruang')).toMatchObject({ type: 'list' })
  expect(dv('Volume')).toMatchObject({ type: 'decimal' })
  expect(teksSemua(wb.getWorksheet('Petunjuk')!)).toEqual(expect.arrayContaining(['Cara mengisi template RAB', 'Kolom', 'Wajib', 'Pilihan Kategori']))
  const ct = wb.getWorksheet('Contoh')!
  expect((ct.getRow(2).values as unknown[]).slice(1)).toEqual([...KOLOM_TEMPLATE.RAB])
  expect(teksSemua(ct)).toEqual(expect.arrayContaining(['Pekerjaan beton', 'Sloof', 'Kolom']))
})

test('tulisRabXlsx menulis rumus jumlah, subtotal, total dengan nilai sama dengan hitungRab', async () => {
  const data = dataRabContoh({ lumpsum: true }) as unknown as DataRab
  const ws = (await buka(await tulisRabXlsx(data))).getWorksheet('RAB')!
  const sel: { alamat: string; rumus?: string; hasil: unknown }[] = []
  ws.eachRow((row) => row.eachCell((c) => {
    const v = c.value as ExcelJS.CellFormulaValue
    if (v && typeof v === 'object' && 'formula' in v) sel.push({ alamat: c.address, rumus: v.formula, hasil: v.result })
  }))
  const jumlahBata = sel.find((s) => /^ROUND\(D\d+\*E\d+,0\)$/.test(s.rumus!) && s.hasil === 1573563)
  expect(jumlahBata).toBeDefined()
  const subtotal = sel.find((s) => s.rumus!.startsWith('SUM(') && s.hasil === 2773563)
  expect(subtotal).toBeDefined()
  const total = sel.filter((s) => s.hasil === 2773563)
  expect(total.length).toBeGreaterThanOrEqual(2)
  expect(ws.pageSetup.paperSize).toBe(9)
  expect(ws.pageSetup.orientation).toBe('landscape')
})

const teksSemua = (ws: ExcelJS.Worksheet) => {
  const t: string[] = []
  ws.eachRow((row) => row.eachCell((c) => { if (typeof c.value === 'string') t.push(c.value) }))
  return t
}

test('ekspor RAB draf dengan harga kosong: tanda DRAF, "Harga belum ada", dan catatan total belum lengkap', async () => {
  const data = dataRabContoh({ tanpaHarga: 'M.PASIR' }) as unknown as DataRab
  const t = teksSemua((await buka(await tulisRabXlsx(data))).getWorksheet('RAB')!)
  expect(t).toContain('DRAF')
  expect(t).toContain('Harga belum ada')
  expect(t).toContain('Catatan: sebagian harga dasar belum ada, total belum lengkap.')
})

test('ekspor RAB disahkan dan lengkap tanpa tanda DRAF maupun catatan', async () => {
  const data = dataRabContoh({ status: 'disahkan' }) as unknown as DataRab
  const t = teksSemua((await buka(await tulisRabXlsx(data))).getWorksheet('RAB')!)
  expect(t).not.toContain('DRAF')
  expect(t.some((x) => x.includes('belum'))).toBe(false)
})

test('format volume: bilangan bulat tanpa titik, pecahan sampai 4 desimal', async () => {
  const data = dataRabContoh({ lumpsum: true }) as unknown as DataRab
  const ws = (await buka(await tulisRabXlsx(data))).getWorksheet('RAB')!
  const fmt: Record<string, string> = {}
  ws.eachRow((row) => { const c = row.getCell(4); if (typeof c.value === 'number') fmt[String(c.value)] = c.numFmt })
  expect(fmt['12.5']).toBe('#,##0.00####')
  expect(fmt['1']).toBe('#,##0.00####')
})

test('ekspor Excel lengkap: Rekap, RAB berjenjang, Analisa tertaut, Kurva S, Harga Dasar, Daftar Analisa', async () => {
  const data = dataRabContoh({ lumpsum: true, status: 'disahkan' }) as unknown as DataRab
  const wb = await buka(await tulisRabXlsx(data, {
    kodeAhsp: new Map([['a1', 'A.4.4.1.10']]), tanggalMulai: '2026-08-03', durasiHari: 14,
    jadwal: [{ rab_item_id: 'i1', minggu_mulai: 1, minggu_selesai: 2 }, { rab_item_id: 'i2', minggu_mulai: 1, minggu_selesai: 1 }],
  }))
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Rekap', 'RAB', 'Analisa', 'Kurva S', 'Harga Dasar', 'Daftar Analisa'])
  const rab = wb.getWorksheet('RAB')!
  expect(teksSemua(rab)).toEqual(expect.arrayContaining(['Pekerjaan dinding', 'Pekerjaan persiapan']))
  // harga satuan baris AHSP tertaut ke lembar Analisa
  const tautan: string[] = []
  rab.eachRow((r) => { const v = r.getCell(5).value as ExcelJS.CellFormulaValue; if (v && typeof v === 'object' && 'formula' in v) tautan.push(`${v.formula}=${v.result}`) })
  expect(tautan.some((t) => /^Analisa!G\d+=125885$/.test(t))).toBe(true)
  const an = wb.getWorksheet('Analisa')!
  expect(teksSemua(an)).toEqual(expect.arrayContaining(['[A.4.4.1.10] - Pasangan bata (m²)', 'Tenaga kerja', 'Material', 'M.BATA',
    'Jumlah harga tenaga, material dan peralatan (A + B + C)', 'Overhead dan keuntungan (0%)', 'Harga satuan pekerjaan (D + E)']))
  // F (harga satuan) = ROUND(D + E): kolom huruf A–F di kolom pertama
  const huruf: string[] = []
  an.eachRow((r) => { const v = r.getCell(1).value; if (typeof v === 'string' && /^[A-F]$/.test(v)) huruf.push(v) })
  expect(huruf).toEqual(expect.arrayContaining(['A', 'B', 'D', 'E', 'F']))
  const ks = wb.getWorksheet('Kurva S')!
  expect(teksSemua(ks)).toEqual(expect.arrayContaining(['Rencana mingguan (%)', 'Rencana kumulatif (%)', 'M1', 'M2']))
  let kumAkhir: unknown
  ks.eachRow((r) => { if (r.getCell(2).value === 'Rencana kumulatif (%)') kumAkhir = (r.getCell(r.cellCount).value as ExcelJS.CellFormulaValue).result })
  expect(kumAkhir).toBeCloseTo(100, 1)
  const hspk = wb.getWorksheet('Harga Dasar')!
  expect((hspk.getRow(1).values as unknown[]).slice(1)).toEqual([...KOLOM_TEMPLATE.SUMBER_DAYA])
  expect(teksSemua(hspk)).toContain('M.BATA')
  const db = wb.getWorksheet('Daftar Analisa')!
  expect((db.getRow(1).values as unknown[]).slice(1)).toEqual([...KOLOM_TEMPLATE.AHSP])
  expect(db.rowCount).toBe(1 + 7)
  const rk = wb.getWorksheet('Rekap')!
  expect(teksSemua(rk)).toContain('REKAPITULASI RENCANA ANGGARAN BIAYA')
  // rupiah ditulis lengkap; "(Rp)" hanya di kepala kolom; uraian kiri, jumlah kanan, sisanya tengah
  expect(teksSemua(rab)).toEqual(expect.arrayContaining(['Harga Satuan (Rp)', 'Jumlah Harga (Rp)']))
  expect(rab.getColumn(6).numFmt).toBe('#,##0.00')
  const baris = rab.getRow(rab.rowCount - 2)
  expect([2, 3, 5, 6].map((k) => baris.getCell(k).alignment?.horizontal)).toEqual(['left', 'center', 'center', 'right'])
})

test('ekspor Excel RAB berjenjang: judul I › sub judul a dari kolom kelompok, tidak ditulis dengan tanda ›', async () => {
  const d = dataRabContoh({ lumpsum: true, status: 'disahkan' }) as unknown as DataRab
  const data = { ...d, item: d.item.map((i) => ({ ...i, kelompok: i.id === 'i1' ? 'Pekerjaan dinding › Dinding kelas' : 'Pekerjaan dinding › Papan' })) } as DataRab
  const rab = (await buka(await tulisRabXlsx(data))).getWorksheet('RAB')!
  const kepala: string[] = []
  rab.eachRow((r) => { const a = r.getCell(1).value; if (typeof a === 'string' && /^(I|a|b)$/.test(a)) kepala.push(`${a} ${r.getCell(2).value}`) })
  expect(kepala).toEqual(['I Pekerjaan dinding', 'a Dinding kelas', 'b Papan'])
  expect(teksSemua(rab).some((t) => t.includes('›'))).toBe(false)
})

test('review: AHSP tanpa komponen tidak menghasilkan rumus rusak (E0:E…) di lembar Analisa', async () => {
  const data = { ...dataRabContoh({ status: 'disahkan' }), komponen: [] } as unknown as DataRab
  const an = (await buka(await tulisRabXlsx(data, { kodeAhsp: new Map([['a1', 'A.1']]) }))).getWorksheet('Analisa')!
  const rumus: string[] = []
  an.eachRow((r) => r.eachCell((c) => { const v = c.value as ExcelJS.CellFormulaValue; if (v && typeof v === 'object' && 'formula' in v) rumus.push(v.formula) }))
  expect(teksSemua(an)).toContain('[A.1] - Pasangan bata (m²)')
  expect(rumus.filter((f) => /[A-Z]0\b|[A-Z]0:/.test(f))).toEqual([])
})
