// @vitest-environment node
import ExcelJS from 'exceljs'
import { bacaSheet, bacaWorkbook, templateXlsx } from './excel-io'
import { KOLOM_TEMPLATE, NAMA_LEMBAR, parseAhsp, parseSumberDaya, type JenisTemplate } from './excel-core'
import { parseDes } from './desimal'
import { kenaliFile } from './kenali-file'

const SEMUA = ['SUMBER_DAYA', 'AHSP', 'RAB'] as const
const KODE = [
  { kode: 'L.01', uraian: 'Pekerja', satuan: 'OH' }, { kode: 'L.02', uraian: 'Tukang batu', satuan: 'OH' },
  { kode: 'M.01', uraian: 'Semen', satuan: 'kg' }, { kode: 'M.02', uraian: 'Pasir', satuan: 'm3' },
]
const ANALISA = [{ kode: 'A.4.1.1.7', uraian: 'Beton K-175', satuan: 'm3' }]
const ACUAN = { SUMBER_DAYA: { kategori: ['Kayu', 'Agregat'] }, AHSP: { kode: KODE }, RAB: { kode: ANALISA } }

async function buka(buf: ArrayBuffer | ExcelJS.Buffer) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf as ArrayBuffer)
  return wb
}
const nilai = (ws: ExcelJS.Worksheet, baris: number) => (ws.getRow(baris).values as unknown[]).slice(1)

/** Seperti pemakai: unduh template, isi lembar isian (baris contoh atau `baris`), simpan. */
async function isiDanSimpan(jenis: JenisTemplate, baris?: unknown[][], ubah?: (wb: ExcelJS.Workbook) => void) {
  const wb = await buka(await templateXlsx(jenis, ACUAN[jenis]))
  const ws = wb.getWorksheet(NAMA_LEMBAR[jenis])!
  const ct = wb.getWorksheet('Contoh')!
  const isi = baris ?? Array.from({ length: ct.rowCount - 2 }, (_, i) => nilai(ct, i + 3))
  isi.forEach((r, i) => r.forEach((v, k) => { ws.getCell(i + 2, k + 1).value = v as ExcelJS.CellValue }))
  ubah?.(wb)
  return new Blob([(await wb.xlsx.writeBuffer()) as ArrayBuffer])
}

test.each(SEMUA)('template %s: susunan lembar seragam, terbuka di lembar isian yang kosong, kepala beku dan berwarna', async (jenis) => {
  const wb = await buka(await templateXlsx(jenis, ACUAN[jenis]))
  expect(wb.worksheets.map((w) => w.name).slice(0, 3)).toEqual(['Petunjuk', NAMA_LEMBAR[jenis], 'Contoh'])
  expect(wb.views[0].activeTab).toBe(1)
  const ws = wb.getWorksheet(NAMA_LEMBAR[jenis])!
  expect(ws.rowCount).toBe(1)
  expect(nilai(ws, 1)).toEqual([...KOLOM_TEMPLATE[jenis]])
  expect(nilai(wb.getWorksheet('Contoh')!, 2)).toEqual([...KOLOM_TEMPLATE[jenis]])
  expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
  ws.getRow(1).eachCell((c) => {
    expect(c.fill).toMatchObject({ pattern: 'solid' })
    expect(c.dataValidation.prompt).toMatch(/^(Wajib|Boleh kosong)\. /)
    expect(c.dataValidation.prompt!.length).toBeLessThanOrEqual(255)
  })
  // batas Excel: daftar pilihan 255 huruf, pesan 225 huruf; lebih dari itu file dianggap rusak
  for (let k = 1; k <= KOLOM_TEMPLATE[jenis].length; k++) {
    const v = ws.getCell(2, k).dataValidation
    expect(String(v?.formulae?.[0] ?? '').length).toBeLessThanOrEqual(257)
    expect((v?.error ?? '').length).toBeLessThanOrEqual(225)
  }
})

test('dropdown: jenis, satuan, kategori, dan kode dari web', async () => {
  const dv = async (jenis: JenisTemplate, kolom: string, baris = 2) => {
    const ws = (await buka(await templateXlsx(jenis, ACUAN[jenis]))).getWorksheet(NAMA_LEMBAR[jenis])!
    return ws.getCell(baris, (KOLOM_TEMPLATE[jenis] as readonly string[]).indexOf(kolom) + 1).dataValidation
  }
  expect(await dv('SUMBER_DAYA', 'Jenis', 2001)).toMatchObject({ type: 'list', formulae: ['"Upah,Material,Alat"'] })
  expect(await dv('SUMBER_DAYA', 'Kategori')).toMatchObject({ type: 'list', formulae: ["'Daftar Kategori'!$A$2:$A$3"] })
  expect(await dv('SUMBER_DAYA', 'Harga Dasar (Rp)')).toMatchObject({ type: 'whole' })
  expect(await dv('AHSP', 'Kode Harga Dasar')).toMatchObject({ type: 'list', formulae: ["'Daftar Harga Dasar'!$A$2:$A$5"] })
  expect(await dv('AHSP', 'Koefisien')).toMatchObject({ type: 'decimal' })
  expect(await dv('RAB', 'Kode Analisa')).toMatchObject({ type: 'list', formulae: ["'Daftar Kode Analisa'!$A$2:$A$2"] })
  expect(await dv('RAB', 'Kategori')).toMatchObject({ formulae: ['"Rehabilitasi,Bangunan baru,Sanitasi,Management,Mebeler"'] })
})

test('harga dasar: unduh, isi, impor lagi tanpa galat dan nilainya sama', async () => {
  const r = parseSumberDaya(await bacaSheet(await isiDanSimpan('SUMBER_DAYA'), 'SUMBER_DAYA'))
  expect(r.galat).toEqual([])
  expect(r.data).toHaveLength(5)
  expect(r.data[0]).toEqual({ kode: 'L.01', nama: 'Pekerja', jenis: 'upah', kategori: 'Upah tenaga kerja', satuan: 'OH', harga: 105000n, tkdn_persen: '100' })
  expect(r.data.map((d) => d.jenis)).toEqual(['upah', 'upah', 'bahan', 'bahan', 'alat'])
})

test('analisa: unduh, isi, impor lagi tanpa galat dan koefisiennya tepat', async () => {
  const r = parseAhsp(await bacaSheet(await isiDanSimpan('AHSP'), 'AHSP'), new Set(KODE.map((k) => k.kode)))
  expect(r.galat).toEqual([])
  expect(r.data.map((a) => [a.kode, a.satuan, a.komponen.length])).toEqual([['A.4.4.1', 'm2', 4], ['A.4.4.2', 'm2', 2]])
  expect(r.data[0].komponen[3]).toEqual({ kode_sumber_daya: 'M.02', koefisien: parseDes('0,043') })
})

test('RAB: unduh, isi, impor lagi lewat pengenal file; lembar daftar kode tidak mengecoh', async () => {
  const r = kenaliFile(await bacaWorkbook(await isiDanSimpan('RAB')), ANALISA)
  if (r.jenis !== 'rab') throw new Error(`dikenali sebagai ${r.jenis}`)
  expect(r.sheet).toBe('RAB')
  expect(r.galat).toEqual([])
  expect(r.data.menu.map((m) => m.nama)).toEqual(['Ruang Kelas 1', 'Toilet'])
  expect(r.data.item.map((i) => [i.uraian, i.kelompok, i.kode_ahsp, i.harga_manual])).toEqual([
    ['Pembersihan lokasi', 'Pekerjaan persiapan', null, 750000n],
    ['Beton sloof 15/20', 'Pekerjaan beton › Sloof', 'A.4.1.1.7', null],
    ['Beton kolom praktis 15/15', 'Pekerjaan beton › Kolom', 'A.4.1.1.7', null],
    ['Pasang kloset duduk', 'Pekerjaan sanitasi', null, 1850000n],
  ])
})

test('template yang belum diisi memberi pesan jelas, bukan "0 item siap diimpor"', async () => {
  const pesan = [{ baris: 2, pesan: expect.stringContaining('Belum ada isian') }]
  expect(parseSumberDaya(await bacaSheet(new Blob([await templateXlsx('SUMBER_DAYA')]), 'SUMBER_DAYA')).galat).toEqual(pesan)
  expect(parseAhsp(await bacaSheet(new Blob([await templateXlsx('AHSP')]), 'AHSP'), new Set()).galat).toEqual(pesan)
  expect(kenaliFile(await bacaWorkbook(new Blob([await templateXlsx('RAB')])), [])).toMatchObject({ jenis: 'rab', galat: pesan })
})

test('tetap terbaca bila lembar diganti nama, lembar lain dihapus, kolom digeser, atau isian memakai rumus', async () => {
  const f = await isiDanSimpan('SUMBER_DAYA', undefined, (wb) => {
    wb.removeWorksheet(wb.getWorksheet('Petunjuk')!.id)
    const ws = wb.getWorksheet('Harga Dasar')!
    ws.name = 'Harga Bogor'
    ws.getCell('F2').value = { formula: '100000+5000', result: 105000 }
    ws.spliceColumns(1, 0, ['No', 1, 2, 3, 4, 5])
  })
  const r = parseSumberDaya(await bacaSheet(f, 'SUMBER_DAYA'))
  expect(r.galat).toEqual([])
  expect(r.data[0].harga).toBe(105000n)
})

test('template lama (satu lembar SUMBER_DAYA) masih terbaca; file yang salah diberi pesan', async () => {
  const wb = new ExcelJS.Workbook()
  wb.addWorksheet('SUMBER_DAYA').addRows([['Kode', 'Uraian', 'Jenis', 'Satuan', 'Harga'], ['M.01', 'Semen Portland', 'bahan', 'kg', 1300]])
  const lama = new Blob([(await wb.xlsx.writeBuffer()) as ArrayBuffer])
  expect(parseSumberDaya(await bacaSheet(lama, 'SUMBER_DAYA'))).toMatchObject({ galat: [], data: [{ kode: 'M.01', harga: 1300n }] })
  await expect(bacaSheet(new Blob([await templateXlsx('RAB')]), 'SUMBER_DAYA')).rejects.toThrow('Lembar Harga Dasar tidak ditemukan')
})
