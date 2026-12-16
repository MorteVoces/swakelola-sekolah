// @vitest-environment node
import ExcelJS from 'exceljs'
import { bukuMaterialKeExcel } from './excel-logistik'
import { bukuMaterial } from './logistik-core'

test('buku material ke Excel format klien: satu lembar per jenis material, kepala bertingkat, TTD KS/Pelaksana/Sekretaris', async () => {
  const buku = bukuMaterial([
    { id: 'a', tanggal: '2026-08-01', nama: 'Semen', satuan: 'zak', jenis: 'masuk', volume: 40, keterangan: '', nomor_bpb: '1' },
    { id: 'b', tanggal: '2026-08-05', nama: 'Semen', satuan: 'zak', jenis: 'keluar', volume: 15, keterangan: 'Pondasi', nomor_bpb: '' },
    { id: 'c', tanggal: '2026-08-03', nama: 'Pasir pasang', satuan: 'm3', jenis: 'masuk', volume: 4, keterangan: '', nomor_bpb: '2' },
  ])
  const buf = await bukuMaterialKeExcel({ buku, lokasi: 'Kota Bogor', jabatanKepala: 'Kepala SD Negeri Bantarjati 5',
    pejabat: { kepala_sekolah: 'Bu Kepala', nip_kepala: '1971', pelaksana: 'Pak Pelaksana', sekretaris: 'Bu Sekretaris' } })
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Pasir pasang', 'Semen'])
  const ws = wb.getWorksheet('Semen')!
  expect(ws.getCell('A1').value).toBe('BUKU MATERIAL')
  expect(ws.getCell('A2').value).toBe('Jenis Material: Semen')
  expect(['A4', 'B4', 'C4', 'D4', 'H4'].map((a) => ws.getCell(a).value)).toEqual(['NO', 'TANGGAL', 'NOMOR URUT BPB*)', 'MATERIAL', 'KETERANGAN'])
  expect(['D5', 'E5', 'F5', 'G5'].map((a) => ws.getCell(a).value)).toEqual(['MASUK', 'Sat', 'KELUAR', 'Sat'])
  expect([1, 2, 3, 4, 5, 6, 7, 8].map((k) => ws.getRow(6).getCell(k).value)).toEqual([1, '01/08/2026', '1', 40, 'zak', null, null, null])
  expect([1, 2, 3, 4, 5, 6, 7, 8].map((k) => ws.getRow(7).getCell(k).value)).toEqual([2, '05/08/2026', null, null, null, 15, 'zak', 'Pondasi'])
  const jml = ws.getRow(8)
  expect([jml.getCell(1).value, jml.getCell(4).value, jml.getCell(6).value]).toEqual(['Jumlah', 40, 15])
  expect(ws.getRow(9).getCell(1).value).toBe('Sisa')
  expect(ws.getRow(9).getCell(4).value).toBe(25)
  const teks: string[] = []
  ws.eachRow((r) => r.eachCell((c) => { if (typeof c.value === 'string') teks.push(c.value) }))
  expect(teks).toEqual(expect.arrayContaining(['BPB : Buku Penerimaan Barang', 'Mengetahui,', 'Kepala SD Negeri Bantarjati 5', 'Pelaksana', 'Sekretaris/Logistik',
    'Bu Kepala', 'Pak Pelaksana', 'Bu Sekretaris', 'NIP 1971']))
})

test('nama lembar unik dan aman untuk Excel (tanpa karakter terlarang, ≤31 huruf)', async () => {
  const buku = bukuMaterial([
    { id: 'a', tanggal: '2026-08-01', nama: 'Besi 10 mm / polos [SNI]', satuan: 'btg', jenis: 'masuk', volume: 1, keterangan: '', nomor_bpb: '' },
    { id: 'b', tanggal: '2026-08-01', nama: 'Besi 10 mm / polos [SNI]', satuan: 'kg', jenis: 'masuk', volume: 1, keterangan: '', nomor_bpb: '' },
  ])
  const buf = await bukuMaterialKeExcel({ buku, lokasi: '', jabatanKepala: 'Kepala Sekolah', pejabat: {} })
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  const nama = wb.worksheets.map((w) => w.name)
  expect(new Set(nama).size).toBe(2)
  for (const n of nama) { expect(n.length).toBeLessThanOrEqual(31); expect(n).not.toMatch(/[\\/?*[\]:]/) }
})
