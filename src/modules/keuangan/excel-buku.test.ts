// @vitest-environment node
import ExcelJS from 'exceljs'
import { bukuKeExcel } from './excel-buku'

test('buku ke Excel: identitas, baris transaksi, saldo berjalan & jumlah sebagai rumus dengan hasil tersimpan', async () => {
  const buf = await bukuKeExcel({
    judul: 'BUKU KAS UMUM', periode: 'Agustus 2026', sekolah: 'SD Negeri Bantarjati 5', npsn: '20219105',
    buku: { saldoAwal: 1_000, totalDebet: 500, totalKredit: 200, saldoAkhir: 1_300, baris: [
      { id: 'a', tanggal: '2026-08-02', uraian: 'Dana masuk', nomor_bukti: '', debet: 500, kredit: 0, saldo: 1_500 },
      { id: 'b', tanggal: '2026-08-03', uraian: 'Semen', nomor_bukti: 'N-1', debet: 0, kredit: 200, saldo: 1_300 },
    ] },
  })
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  const ws = wb.worksheets[0]
  expect(ws.name).toBe('BKU Agustus 2026')
  expect(ws.getCell('A1').value).toBe('BUKU KAS UMUM')
  const baris = (teks: string) => { let n = 0; ws.eachRow((r, i) => { if (r.getCell(3).value === teks) n = i }); return ws.getRow(n) }
  expect(baris('Saldo awal').getCell(6).value).toBe(1_000)
  const semen = baris('Semen')
  expect(semen.getCell(6).value).toMatchObject({ formula: expect.stringMatching(/^F\d+\+D\d+-E\d+$/), result: 1_300 })
  const jumlah = baris('Jumlah')
  expect(jumlah.getCell(4).value).toMatchObject({ formula: expect.stringMatching(/^SUM\(D\d+:D\d+\)$/), result: 500 })
})
