import { nomorBuku, nomorBukuBaru, romawi, untukPembayaran, uraianRekening } from './kuitansi-core'

test('angka romawi bulan', () => {
  expect([1, 4, 9, 12].map(romawi)).toEqual(['I', 'IV', 'IX', 'XII'])
})

test('nomor buku: pakai nomor bukti bila diisi; bila kosong BNU <urut pengeluaran>/REVIT/<bulan romawi>/<tahun>', () => {
  const trx = [
    { id: 'b', tanggal: '2026-09-02', jenis: 'keluar', nomor_bukti: '' },
    { id: 'm', tanggal: '2026-08-01', jenis: 'masuk', nomor_bukti: '' },
    { id: 'a', tanggal: '2026-08-07', jenis: 'keluar', nomor_bukti: '' },
    { id: 'c', tanggal: '2026-09-02', jenis: 'keluar', nomor_bukti: 'BNU 7/REVIT/IX/2026' },
  ]
  expect(nomorBuku(trx[2], trx)).toBe('BNU 1/REVIT/VIII/2026')
  expect(nomorBuku(trx[0], trx)).toBe('BNU 2/REVIT/IX/2026')
  expect(nomorBuku(trx[3], trx)).toBe('BNU 7/REVIT/IX/2026')
})

test('uraian kode rekening dari daftar; kode tak dikenal kosong', () => {
  expect(uraianRekening('5.1.02.01.01.0001')).toBe('Belanja Bahan-Bahan Bangunan dan Konstruksi')
  expect(uraianRekening('9.9.9')).toBe('')
})

test('untuk pembayaran: uraian rekening, uraian transaksi, sumber dana revitalisasi, tahun, sesuai nota terlampir', () => {
  expect(untukPembayaran({ uraian: 'Semen 40 zak', kode_rekening: '5.1.02.01.01.0001' }, 2026))
    .toBe('Belanja Bahan-Bahan Bangunan dan Konstruksi, Semen 40 zak, sumber dana Bantuan Pemerintah Program Revitalisasi Satuan Pendidikan tahun 2026, sesuai nota terlampir')
  expect(untukPembayaran({ uraian: 'Upah tukang', kode_rekening: '' }, 2026))
    .toBe('Upah tukang, sumber dana Bantuan Pemerintah Program Revitalisasi Satuan Pendidikan tahun 2026, sesuai nota terlampir')
})

test('nomor otomatis berurut menurut urutan input (dibuat_pada), bukan tanggal: transaksi susulan tidak menggeser nomor lama', () => {
  const trx = [
    { id: 'z', tanggal: '2026-08-10', jenis: 'keluar', nomor_bukti: '', dibuat_pada: '2026-08-10T01:00:00Z' },
    { id: 'a', tanggal: '2026-08-05', jenis: 'keluar', nomor_bukti: '', dibuat_pada: '2026-08-12T01:00:00Z' },
  ]
  expect(nomorBuku(trx[0], trx)).toBe('BNU 1/REVIT/VIII/2026')
  expect(nomorBuku(trx[1], trx)).toBe('BNU 2/REVIT/VIII/2026')
})

test('nomor baru saat menyimpan: lanjut dari nomor BNU terbesar yang tersimpan', () => {
  const trx = [
    { id: 'a', tanggal: '2026-08-05', jenis: 'keluar', nomor_bukti: 'BNU 7/REVIT/VIII/2026' },
    { id: 'b', tanggal: '2026-08-06', jenis: 'keluar', nomor_bukti: 'N-01' },
    { id: 'c', tanggal: '2026-08-07', jenis: 'keluar', nomor_bukti: '' },
  ]
  expect(nomorBukuBaru(trx, '2026-09-02')).toBe('BNU 8/REVIT/IX/2026')
  expect(nomorBukuBaru([], '2026-09-02')).toBe('BNU 1/REVIT/IX/2026')
  // transaksi lama tanpa nomor tampil BNU 1..3 di kuitansi: nomor baru harus di atasnya
  const lama = ['a', 'b', 'c'].map((id) => ({ id, tanggal: '2026-08-05', jenis: 'keluar', nomor_bukti: '' }))
  expect(nomorBukuBaru(lama, '2026-09-02')).toBe('BNU 4/REVIT/IX/2026')
})
