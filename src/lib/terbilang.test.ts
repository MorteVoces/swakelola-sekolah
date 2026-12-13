import { terbilang } from './terbilang'

test('terbilang rupiah', () => {
  expect(terbilang(0)).toBe('Nol Rupiah')
  expect(terbilang(11)).toBe('Sebelas Rupiah')
  expect(terbilang(19)).toBe('Sembilan Belas Rupiah')
  expect(terbilang(1000)).toBe('Seribu Rupiah')
  expect(terbilang(1_000_000)).toBe('Satu Juta Rupiah')
  expect(terbilang(100_300_000)).toBe('Seratus Juta Tiga Ratus Ribu Rupiah')
  expect(terbilang(392_426_700)).toBe(
    'Tiga Ratus Sembilan Puluh Dua Juta Empat Ratus Dua Puluh Enam Ribu Tujuh Ratus Rupiah',
  )
  expect(terbilang(2_000_000_000)).toBe('Dua Miliar Rupiah')
})

test('terbilangAngka dan kalimat tanggal berita acara', async () => {
  const { terbilangAngka, kalimatTanggal } = await import('./terbilang')
  expect(terbilangAngka(18)).toBe('Delapan Belas')
  expect(terbilangAngka(2026)).toBe('Dua Ribu Dua Puluh Enam')
  expect(kalimatTanggal('2026-08-18')).toBe('Selasa tanggal Delapan Belas bulan Agustus tahun Dua Ribu Dua Puluh Enam')
  expect(kalimatTanggal('2026-11-30')).toBe('Senin tanggal Tiga Puluh bulan November tahun Dua Ribu Dua Puluh Enam')
})
