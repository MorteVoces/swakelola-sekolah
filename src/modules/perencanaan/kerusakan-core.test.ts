import { KELAS_RUSAK, KOMPONEN_BAWAAN, klasifikasiKerusakan, rusakKomponen, sistemKomponen, tingkatKerusakan, validasiKomponen } from './kerusakan-core'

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

test('PUPR tahap 2: % rusak komponen = Σ(volume per tingkat × faktor) / volume total', () => {
  const c = { nama: 'Plafon', bobot: 7, rusak: 0, keterangan: '', satuan: 'm2', volume: 56, kelas: [6, 0, 0, 20, 0, 0, 30] }
  // (20×0,5 + 30×1) / 56 = 71,43%
  expect(rusakKomponen(c)).toBeCloseTo(71.43, 2)
  expect(tingkatKerusakan([{ ...c, bobot: 100 }])).toBeCloseTo(71.43, 2)
})

test('PUPR: tingkat 1–7 sesuai formulir (faktor 0 s.d. 1); tanpa volume tahap 2 dipakai isian % manual', () => {
  expect(KELAS_RUSAK.map((k) => [k.label, k.faktor])).toEqual([
    ['Tidak rusak', 0], ['Sangat ringan', 0.2], ['Ringan', 0.35], ['Sedang', 0.5], ['Berat', 0.7], ['Sangat berat', 0.85], ['Tidak sesuai/tidak ada', 1],
  ])
  expect(rusakKomponen({ nama: 'Dinding', bobot: 10, rusak: 40, keterangan: '', tahap1: 'Tidak membahayakan keselamatan' })).toBe(40)
  expect(rusakKomponen({ nama: 'Dinding', bobot: 10, rusak: 40, keterangan: '', volume: 10, kelas: [0, 0, 0, 0, 0, 0, 0] })).toBe(40)
  // contoh formulir: kolom 18 unit, 10 sangat ringan, 8 ringan, 4 tidak sesuai → (2 + 2,8 + 4) / 18 = 48,89% (formulir menampilkan 49%)
  expect(rusakKomponen({ nama: 'Kolom', bobot: 10, rusak: 0, keterangan: '', volume: 18, kelas: [0, 10, 8, 0, 0, 0, 4] })).toBeCloseTo(48.89, 2)
})

test('sistem komponen: struktur, arsitektur, utilitas', () => {
  expect(KOMPONEN_BAWAAN.map((k) => sistemKomponen(k.nama))).toEqual([
    'Struktur', 'Struktur', 'Arsitektur', 'Arsitektur', 'Arsitektur', 'Struktur', 'Arsitektur', 'Arsitektur', 'Utilitas', 'Utilitas', 'Arsitektur',
  ])
  expect(sistemKomponen('Instalasi air bersih')).toBe('Utilitas')
})

test('validasi: volume per tingkat tidak boleh melebihi volume total', () => {
  const k = KOMPONEN_BAWAAN.map((x, i) => (i === 0 ? { ...x, volume: 10, kelas: [5, 0, 0, 6, 0, 0, 0] } : x))
  expect(validasiKomponen(k)).toContain('Volume per tingkat kerusakan Struktur bawah (pondasi, sloof) melebihi volume total.')
})
