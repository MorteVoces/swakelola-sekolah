import { cekPagu, nilaiCco, nomorCco } from './cco-core'

test('nilai CCO memisahkan pekerjaan tambah dan kurang', () => {
  expect(nilaiCco([
    { volume_semula: 100, volume_menjadi: 110, harga_satuan: 1000 },
    { volume_semula: 20, volume_menjadi: 15, harga_satuan: 2000 },
    { volume_semula: 0, volume_menjadi: 2, harga_satuan: 500 },
  ])).toEqual({ tambah: 11000, kurang: 10000, bersih: 1000 })
})

test('nilai kontrak baru dibandingkan dengan nilai bantuan', () => {
  expect(cekPagu(299_000_000, 2_000_000, 300_000_000)).toEqual({ baru: 301_000_000, melebihi: true })
  expect(cekPagu(299_000_000, -2_000_000, 300_000_000).melebihi).toBe(false)
})

test('pembulatan per sisi (jumlah semula & menjadi dibulatkan sendiri-sendiri), sama dengan tabel CCO & BA', () => {
  // 1,5 → 1 dan 1 → 1,5 pada harga 3: tiap baris Rp 5 → Rp 3 dan Rp 3 → Rp 5 (dibulatkan) → bersih 0
  expect(nilaiCco([
    { volume_semula: 1.5, volume_menjadi: 1, harga_satuan: 3 },
    { volume_semula: 1, volume_menjadi: 1.5, harga_satuan: 3 },
  ]).bersih).toBe(0)
})

test('nomor CCO berikutnya melanjutkan yang tertinggi', () => {
  expect(nomorCco([])).toBe('CCO-01')
  expect(nomorCco([{ nomor: 'CCO-02' }])).toBe('CCO-03')
  expect(nomorCco([{ nomor: '001/BA/2026' }, { nomor: '' }])).toBe('CCO-03')
})
