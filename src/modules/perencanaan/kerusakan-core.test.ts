import { KOMPONEN_BAWAAN, klasifikasiKerusakan, tingkatKerusakan, validasiKomponen } from './kerusakan-core'

test('komponen bawaan berbobot total 100%', () => {
  expect(KOMPONEN_BAWAAN.reduce((s, k) => s + k.bobot, 0)).toBe(100)
})

test('tingkat kerusakan = Σ bobot × % rusak, dibulatkan 2 desimal', () => {
  expect(tingkatKerusakan([{ nama: 'Dinding', bobot: 20, rusak: 50, keterangan: '' }, { nama: 'Atap', bobot: 30, rusak: 33.333, keterangan: '' }])).toBe(20)
  expect(tingkatKerusakan([])).toBe(0)
})

test('klasifikasi: ≤30 ringan, ≤45 sedang, ≤65 berat, di atas itu total', () => {
  expect([0, 30, 30.01, 45, 46, 65, 65.5].map(klasifikasiKerusakan)).toEqual(['Rusak ringan', 'Rusak ringan', 'Rusak sedang', 'Rusak sedang', 'Rusak berat', 'Rusak berat', 'Rusak total'])
})

test('validasi: bobot total 100%, persen rusak 0–100, nama tidak kosong', () => {
  expect(validasiKomponen(KOMPONEN_BAWAAN)).toEqual([])
  expect(validasiKomponen([{ nama: 'A', bobot: 60, rusak: 0, keterangan: '' }])).toContain('Total bobot komponen harus 100% (sekarang 60%).')
  expect(validasiKomponen([{ nama: '', bobot: 100, rusak: 120, keterangan: '' }])).toEqual(['Nama komponen wajib diisi.', 'Persentase rusak harus 0–100%.'])
})
