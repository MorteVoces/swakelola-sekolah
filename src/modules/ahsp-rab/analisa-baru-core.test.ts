import { hitungAnalisa, kodeBerikut, kodeCustomBerikut } from './analisa-baru-core'

test('kode analisa custom berikutnya: lanjut dari angka KST terbesar, 4 digit', () => {
  expect(kodeCustomBerikut(['KST-0003', 'X-1'])).toBe('KST-0004')
  expect(kodeCustomBerikut([])).toBe('KST-0001')
  expect(kodeCustomBerikut(['KST-0009', 'KST-0002', 'kst-0010'])).toBe('KST-0011')
})

test('kode sumber daya baru memakai awalan SDK', () => {
  expect(kodeBerikut('SDK', ['SDK-0001', 'M.BATA'])).toBe('SDK-0002')
})

test('hitung analisa lisplang: A tenaga, B bahan, C alat, D = A + B + C', () => {
  const r = hitungAnalisa([
    { jenis: 'upah', koefisien: '0,100', harga: 100_000n },
    { jenis: 'upah', koefisien: '0,200', harga: 145_000n },
    { jenis: 'upah', koefisien: '0,020', harga: 175_000n },
    { jenis: 'upah', koefisien: '0,005', harga: 200_000n },
    { jenis: 'bahan', koefisien: '0,350', harga: 95_000n },
    { jenis: 'bahan', koefisien: '0,020', harga: 30_090n },
  ])
  expect(r).toEqual({ A: 43_500n, B: 33_852n, C: 0n, D: 77_352n, E: 0n, F: 77_352n, lengkap: true })
})

test('harga dasar yang belum ada membuat analisa belum lengkap; koefisien tak terbaca dihitung 0', () => {
  const r = hitungAnalisa([
    { jenis: 'alat', koefisien: '1', harga: null },
    { jenis: 'bahan', koefisien: 'abc', harga: 10_000n },
  ])
  expect(r.lengkap).toBe(false)
  expect(r.D).toBe(0n)
})

test('E = overhead + profit dari D, F = D + E', () => {
  const r = hitungAnalisa([{ jenis: 'upah', koefisien: '0,5', harga: 160_000n }, { jenis: 'bahan', koefisien: '1,2', harga: 440_000n }], 10)
  expect(r).toMatchObject({ D: 608_000n, E: 60_800n, F: 668_800n })
})
