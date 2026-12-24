import { balik, pilihRentang, ringkasHasil, satuPerSatu, teksTempel } from './pilih-baris-core'

const U = ['a', 'b', 'c', 'd']

test('balik mencentang dan melepas satu baris tanpa mengubah himpunan lama', () => {
  const lama = new Set(['a'])
  expect([...balik(lama, 'b')]).toEqual(['a', 'b'])
  expect([...balik(lama, 'a')]).toEqual([])
  expect([...lama]).toEqual(['a'])
})

test('rentang berlaku ke dua arah dan menambah pilihan yang sudah ada', () => {
  expect([...pilihRentang(U, new Set(), 'b', 'd')]).toEqual(['b', 'c', 'd'])
  expect([...pilihRentang(U, new Set(['d']), 'c', 'a')].sort()).toEqual(['a', 'b', 'c', 'd'])
})

test('rentang tanpa titik awal yang masih tampil hanya memilih baris itu', () => {
  expect([...pilihRentang(U, new Set(), null, 'c')]).toEqual(['c'])
  expect([...pilihRentang(U, new Set(), 'hilang', 'c')]).toEqual(['c'])
})

test('teks tempelan: angka berkoma desimal, teks mirip rumus tidak dibaca Excel sebagai rumus', () => {
  expect(teksTempel([['No', 'Uraian', 'Harga'], [1, 'Pasir\n(urug)', 1250.5], [2, '+ Semen', 100000n], [3, '=1+1', null]]))
    .toBe('No\tUraian\tHarga\n1\tPasir (urug)\t1250,5\n2\t + Semen\t100000\n3\t =1+1\t')
  expect(teksTempel([['-2,5', '"A" x']])).toBe('-2,5\t"""A"" x"')
})

test('kerja berurutan melanjutkan sisanya saat satu gagal', async () => {
  const h = await satuPerSatu([1, 2, 3], async (x) => { if (x === 2) throw new Error('masih dipakai') })
  expect(h.berhasil).toEqual([1, 3])
  expect(ringkasHasil(h, 'item')).toBe('2 item dihapus, 1 gagal: masih dipakai')
  expect(ringkasHasil({ berhasil: [], gagal: h.gagal }, 'item')).toBe('1 item gagal: masih dipakai')
})
