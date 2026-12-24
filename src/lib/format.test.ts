import { formatRupiah, formatTanggal, formatTanggalPendek, parseRupiah, angkaRupiah, satuanTampil } from './format'

test('formatRupiah memakai titik ribuan', () => {
  expect(formatRupiah(392426700)).toBe('Rp 392.426.700,00')
  expect(formatRupiah(0)).toBe('Rp 0,00')
})

test('parseRupiah menerima gaya Indonesia', () => {
  expect(parseRupiah('392.426.700')).toBe(392426700)
  expect(parseRupiah('Rp 392.426.700,00')).toBe(392426700)
  expect(parseRupiah('392426700')).toBe(392426700)
  expect(parseRupiah('  Rp392.426.700 ')).toBe(392426700)
})

test('parseRupiah menolak yang bukan angka rupiah', () => {
  expect(parseRupiah('abc')).toBeNull()
  expect(parseRupiah('')).toBeNull()
  expect(parseRupiah('12,5')).toBeNull()
  expect(parseRupiah('-5')).toBeNull()
})

test('formatTanggal bahasa Indonesia', () => {
  expect(formatTanggal('2026-08-14')).toBe('14 Agustus 2026')
  expect(formatTanggal('2026-11-30')).toBe('30 November 2026')
})

test('rupiah di sel tabel tanpa Rp dan lengkap dengan sen; kosong jadi tanda pisah', () => {
  expect([angkaRupiah(72500), angkaRupiah(1230012n), angkaRupiah(0), angkaRupiah(-500), angkaRupiah(null)]).toEqual(['72.500,00', '1.230.012,00', '0,00', '-500,00', '—'])
})

test('satuan tampil dengan pangkat, satuan lain apa adanya', () => {
  expect(['m2', 'M3', 'm1', "m'", 'm', 'kg', 'm²', 'bh'].map(satuanTampil)).toEqual(['m²', 'm³', 'm¹', 'm¹', 'm', 'kg', 'm²', 'bh'])
})

test('formatTanggalPendek: bulan disingkat untuk kolom sempit di HP', () => {
  expect(formatTanggalPendek('2026-11-30')).toBe('30 Nov 2026')
  expect(formatTanggalPendek('2026-08-03T10:00:00Z')).toBe('3 Agu 2026')
  expect(formatTanggalPendek('2026-12-24')).toBe('24 Des 2026')
})
