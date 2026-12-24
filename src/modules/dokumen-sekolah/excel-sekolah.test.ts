// @vitest-environment node
import ExcelJS from 'exceljs'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { bastKeExcel, kemajuanKeExcel, kuitansiKeExcel, pendahuluanKeExcel } from './excel-sekolah'
import { susunBast, susunKemajuan, susunKuitansi, susunPendahuluan } from './susun'

const proyek = { id: 'p1', nama_sekolah: 'SD Negeri 1 Kartini', npsn: '20311677', jenjang: 'SD', alamat: 'Jl. Merdeka 1', desa: null, kecamatan: null,
  kabupaten: 'Kota Semarang', provinsi: 'Jawa Tengah', tahun_anggaran: 2026, nilai_bantuan: 300_000_000, nomor_sk: 'SK-01', nomor_pks: 'PKS-77', tanggal_pks: '2026-07-20' } as unknown as Proyek
const pejabat = [{ id: 'a', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Nurjaman', nip: '1980' }, { id: 'b', proyek_id: 'p1', peran: 'bendahara', nama: 'Ratu', nip: '1994' }] as PejabatProyek[]
const menu = [{ id: 'm1', urutan: 1, kategori: 'rehabilitasi' as const, nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'ruang' },
  { id: 'm2', urutan: 2, kategori: 'bangun_baru' as const, nama: 'Toilet Baru', jumlah: 2, satuan: 'unit' }]
// PNG 1×1 px
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0)).buffer
const buka = async (buf: ArrayBuffer) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb }
const teks = (ws: ExcelJS.Worksheet) => { const t: string[] = []; ws.eachRow((r) => r.eachCell((c) => { if (typeof c.value === 'string') t.push(c.value) })); return t }
const cari = (ws: ExcelJS.Worksheet, isi: string) => { let hasil: ExcelJS.Cell | undefined; ws.eachRow((r) => r.eachCell((c) => { if (c.value === isi) hasil = c })); return hasil! }

test('kuitansi: satu lembar per kuitansi, isian lengkap, nominal angka', async () => {
  const k = (n: number, nominal: number) => susunKuitansi({ proyek, pejabat, nomorBuku: `BNU ${n}/REVIT/IX/2026`,
    trx: { tanggal: '2026-09-02', uraian: `Belanja ${n}`, nominal, penerima: 'TB MURNI', penerima_wakil: 'Komang', penerima_jabatan: 'Direktur' } })
  const wb = await buka(await kuitansiKeExcel([k(1, 643_200), k(2, 1_000_000)]))
  expect(wb.worksheets.map((w) => w.name)).toEqual(['BNU 1 REVIT IX 2026', 'BNU 2 REVIT IX 2026'])
  const ws = wb.worksheets[0]
  expect(teks(ws)).toEqual(expect.arrayContaining(['KUITANSI BOSP', 'BNU 1/REVIT/IX/2026', 'Bendahara SD Negeri 1 Kartini',
    'Enam Ratus Empat Puluh Tiga Ribu Dua Ratus Rupiah', 'Kota Semarang, 2 September 2026', 'TB MURNI', 'Komang', 'Direktur', 'Ratu', 'NIP. 1994', 'Nurjaman']))
  const lbl = cari(ws, 'Terbilang Rp')
  expect(ws.getRow(Number(lbl.row)).getCell(4).value).toBe(643_200)
})

test('laporan pendahuluan: tabel bantuan per kategori dengan jumlah = rumus SUM; lembar dokumentasi memuat foto', async () => {
  const d = susunPendahuluan({ proyek, pejabat, menu, nilai: new Map([['m1', 120e6], ['m2', 80e6]]), danaMasuk: { tanggal: '2026-08-07', nominal: 210e6 }, pengawas: 'Budi' })
  const wb = await buka(await pendahuluanKeExcel(d, proyek, [{ menu: 'Ruang Kelas 1', arah: 1, gambar: { buffer: PNG, ext: 'png' } }, { menu: 'Ruang Kelas 1', arah: 2 }]))
  const [lap, dok] = wb.worksheets
  expect([lap.name, dok.name]).toEqual(['Laporan Pendahuluan', 'Dokumentasi'])
  expect(teks(lap)).toEqual(expect.arrayContaining(['LAPORAN PENDAHULUAN (0%)', 'Bangunan baru', 'Toilet Baru', 'Rehabilitasi', 'PKS-77', 'Budi']))
  const jml = cari(lap, 'Jumlah')
  const nilai = lap.getRow(Number(jml.row)).getCell(5).value as ExcelJS.CellFormulaValue
  expect(nilai.formula).toMatch(/^SUM\(/)
  expect(nilai.result).toBe(200e6)
  expect(dok.getImages()).toHaveLength(1)
  expect(teks(dok)).toEqual(expect.arrayContaining(['Ruang Kelas 1', 'Foto arah 1', 'Foto arah 2']))
})

test('laporan kemajuan: pernyataan KS dan lampiran foto berpasangan 0% & ≥50%', async () => {
  const d = susunKemajuan({ proyek, pejabat, menu, dok: { nomor: '421/015', tanggal: '2026-10-01' }, persen: 52.5 })
  const wb = await buka(await kemajuanKeExcel(d, proyek, [{ menu: 'Ruang Kelas 1', nol: { buffer: PNG, ext: 'png' }, akhir: { buffer: PNG, ext: 'png' } }]))
  const ws = wb.worksheets[0]
  expect(teks(ws)).toEqual(expect.arrayContaining(['LAPORAN KEMAJUAN PENYELESAIAN PEKERJAAN', 'NOMOR 421/015', d.pembuka, d.pernyataan[1], 'Nurjaman']))
  expect(wb.worksheets[1].getImages()).toHaveLength(2)
})

test('BAST: pihak, rincian nilai akhir, total rumus SUM dan terbilang', async () => {
  const d = susunBast({ proyek, pejabat, menu, pihak: 'p2sp', nilaiAkhir: { perMenu: new Map([['m1', 119e6], ['m2', 80e6]]), pekerjaanBaru: 0, total: 199e6 },
    progresMenu: new Map([['m1', 100], ['m2', 100]]), progres: 100, cco: null, dok: { nomor: 'BAST/01', tanggal: '2026-11-30' } })
  const wb = await buka(await bastKeExcel(d))
  const ws = wb.worksheets[0]
  expect(teks(ws)).toEqual(expect.arrayContaining(['BERITA ACARA SERAH TERIMA HASIL PEKERJAAN', 'Nomor: BAST/01', 'PIHAK PERTAMA', 'PIHAK KEDUA', d.terbilang]))
  const total = cari(ws, 'Jumlah')
  const v = ws.getRow(Number(total.row)).getCell(4).value as ExcelJS.CellFormulaValue
  expect(v.formula).toMatch(/^SUM\(/)
  expect(v.result).toBe(199e6)
})

test('nama lembar kuitansi selalu unik walau nomor panjang, beda huruf besar-kecil, atau berkutip', async () => {
  const k = (nomorBuku: string) => susunKuitansi({ proyek, pejabat, nomorBuku, trx: { tanggal: '2026-09-02', uraian: 'x', nominal: 1, penerima: 'TB' } })
  const panjang = '001/BKU/SDN CIBADAK 01/REVIT/VIII/2026/'
  const wb = await buka(await kuitansiKeExcel([k(`${panjang}A`), k(`${panjang}B`), k('bnu 1/x'), k('BNU 1/x'), k("'kutip'"), k('History')]))
  const nama = wb.worksheets.map((w) => w.name)
  expect(new Set(nama.map((n) => n.toLowerCase())).size).toBe(6)
  expect(nama.every((n) => n.length <= 31 && !n.startsWith("'") && !n.endsWith("'"))).toBe(true)
})
