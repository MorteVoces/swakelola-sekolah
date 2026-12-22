import { kategoriTampil, kelompokkanSd, kodeSdBerikut } from './material-core'

test('kategori bawaan per jenis bila kosong', () => {
  expect(kategoriTampil({ jenis: 'upah', kategori: null })).toBe('Upah tenaga kerja')
  expect(kategoriTampil({ jenis: 'bahan', kategori: '  ' })).toBe('Material lain-lain')
  expect(kategoriTampil({ jenis: 'bahan', kategori: 'Cat' })).toBe('Cat')
})

test('kelompok: upah, material (abjad), alat; isi urut kode numerik', () => {
  const g = kelompokkanSd([
    { jenis: 'alat', kategori: null, kode: 'E.01' }, { jenis: 'bahan', kategori: 'Kayu', kode: 'M.10' },
    { jenis: 'bahan', kategori: 'Kayu', kode: 'M.9' }, { jenis: 'bahan', kategori: 'Cat', kode: 'M.01' }, { jenis: 'upah', kategori: null, kode: 'L.01' },
  ])
  expect(g.map((x) => x.kategori)).toEqual(['Upah tenaga kerja', 'Cat', 'Kayu', 'Sewa alat'])
  expect(g[2].isi.map((x) => x.kode)).toEqual(['M.9', 'M.10'])
})

test('kode berikutnya per jenis', () => {
  expect(kodeSdBerikut('bahan', ['M.01', 'M.03', 'L.09', 'SDK-0001'])).toBe('M.04')
  expect(kodeSdBerikut('upah', [])).toBe('L.01')
  expect(kodeSdBerikut('alat', ['E.99'])).toBe('E.100')
})
