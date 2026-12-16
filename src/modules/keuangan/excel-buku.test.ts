// @vitest-environment node
import ExcelJS from 'exceljs'
import { bukuBankKeExcel, bukuKeExcel } from './excel-buku'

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

test('buku bank ke Excel format klien: satu lembar per bulan, nomor kolom 1-7, saldo awal dari bulan sebelumnya, TTD', async () => {
  const buf = await bukuBankKeExcel({
    pejabat: { kepala_sekolah: 'Bu Kepala', ketua_p2sp: 'Pak Ketua', bendahara: 'Bu Bendahara' }, jabatanKepala: 'Kepala SD Negeri Bantarjati 5',
    bulan: [
      { bulan: '2026-08', buku: { saldoAwal: 0, totalDebet: 210_000, totalKredit: 20_000, saldoAkhir: 190_000, baris: [
        { id: 'a', tanggal: '2026-08-01', uraian: 'Dana tahap 1', nomor_bukti: '', debet: 210_000, kredit: 0, saldo: 210_000 },
        { id: 'b', tanggal: '2026-08-02', uraian: 'Tarik tunai', nomor_bukti: 'BNU 1', debet: 0, kredit: 20_000, saldo: 190_000 },
      ] } },
      { bulan: '2026-09', buku: { saldoAwal: 190_000, totalDebet: 0, totalKredit: 15_000, saldoAkhir: 175_000, baris: [
        { id: 'd', tanggal: '2026-09-01', uraian: 'Besi', nomor_bukti: 'BNU 2', debet: 0, kredit: 15_000, saldo: 175_000 },
      ] } },
    ],
  })
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  expect(wb.worksheets.map((w) => w.name)).toEqual(['AGU 2026', 'SEP 2026'])
  const [agu, sep] = wb.worksheets
  expect(agu.getCell('A1').value).toBe('BUKU BANK')
  expect(agu.getCell('A2').value).toBe('Bulan Agustus 2026')
  expect([1, 2, 3, 4, 5, 6, 7].map((k) => agu.getRow(4).getCell(k).value)).toEqual(['No', 'Tanggal', 'Uraian', 'No. Bukti', 'Debet/ Penerimaan (Rp.)', 'Kredit/ Pengeluaran (Rp)', 'Saldo'])
  expect([1, 2, 3, 4, 5, 6, 7].map((k) => agu.getRow(5).getCell(k).value)).toEqual([1, 2, 3, 4, 5, 6, 7])
  expect(agu.getCell('C6').value).toBe('Saldo awal')
  expect(agu.getCell('C7').value).toBe('Dana tahap 1')
  expect(agu.getCell('A7').value).toBe(2)
  expect(agu.getCell('G8').value).toMatchObject({ formula: 'G7+E8-F8', result: 190_000 })
  expect(agu.getCell('A9').value).toBe('Jumlah')
  expect(agu.getCell('E9').value).toMatchObject({ formula: 'SUM(E6:E8)', result: 210_000 })
  expect(agu.getCell('G9').value).toMatchObject({ formula: 'E9-F9', result: 190_000 })
  expect(sep.getCell('E6').value).toMatchObject({ formula: "'AGU 2026'!G9", result: 190_000 })
  const teks: string[] = []
  sep.eachRow((r) => r.eachCell((c) => { if (typeof c.value === 'string') teks.push(c.value) }))
  expect(teks).toEqual(expect.arrayContaining(['Mengetahui,', 'Kepala SD Negeri Bantarjati 5', 'Ketua P2SP', 'Bendahara P2SP', 'Bu Kepala', 'Pak Ketua', 'Bu Bendahara']))
})
