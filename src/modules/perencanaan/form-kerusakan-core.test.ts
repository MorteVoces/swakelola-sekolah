import { HASIL_CONTOH, ISIAN_CONTOH } from './form-kerusakan-contoh'
import { alasanKesimpulan, gantiCaraIsi, hitungForm, hitungKomponen, kejanggalan, kesimpulanDariTotal, KOMPONEN_FORM, sisanyaTidakRusak, teksPeriksa, validasiForm, type IsianForm, type IsianKomponen, type KodeKomponen } from './form-kerusakan-core'

const def = (k: KodeKomponen) => KOMPONEN_FORM.find((d) => d.kode === k)!
const hit = (k: KodeKomponen, i: IsianKomponen) => hitungKomponen(def(k), i)
const kelas = (volume: number | undefined, ...kelas: number[]): IsianKomponen => ({ volume, kelas })
const utuh: IsianForm = Object.fromEntries(KOMPONEN_FORM.map((d) => [d.kode, d.pilihan ? { pilihan: 0 } : kelas(d.satuan === '%' ? undefined : 4, d.satuan === '%' ? 100 : 4)]))

test('bobot 16 komponen berjumlah 100%', () => {
  expect(KOMPONEN_FORM).toHaveLength(16)
  expect(KOMPONEN_FORM.reduce((s, d) => s + d.bobot, 0)).toBeCloseTo(100, 10)
})

test('contoh Excel: tiap komponen dan total sama, 47,36% rusak berat', () => {
  const h = hitungForm(ISIAN_CONTOH)
  for (const k of h.komponen) {
    expect(k.tingkat).toBeCloseTo(HASIL_CONTOH[k.def.kode][0], 8)
    expect(k.sumbangan).toBeCloseTo(HASIL_CONTOH[k.def.kode][1], 8)
  }
  expect(h.total).toBeCloseTo(0.4736458333, 8)
  expect(h.belum).toEqual([])
  expect(h.keselamatan).toBe('tidak-membahayakan')
  expect(h.kesimpulan).toBe('Rusak berat')
  expect(alasanKesimpulan(h)).toEqual(['Nilai kerusakan 47,36%: di atas 45%.', 'Penyumbang terbesar: Dinding / Partisi 9,62%, Lantai 9,14% dan Atap 7,00%.'])
  expect(kejanggalan(h)).toEqual([expect.stringContaining('Atap 100% tidak sesuai atau tidak ada'), expect.stringContaining('Kusen dan Pintu seluruhnya tidak ada')])
})

test('batas kesimpulan: 0, sampai 30%, sampai 45%, di atasnya', () => {
  expect([0, 0.001, 0.3, 0.3001, 0.45, 0.4501].map(kesimpulanDariTotal)).toEqual(['Tidak ada kerusakan', 'Rusak ringan', 'Rusak ringan', 'Rusak sedang', 'Rusak sedang', 'Rusak berat'])
})

test.each<[KodeKomponen, IsianKomponen, string | null]>([
  ['kolom', kelas(10, 10), 'aman'],
  ['kolom', kelas(10, 0, 5, 5), 'tidak-membahayakan'],
  ['kolom', kelas(10, 8, 0, 0, 2), 'tidak-membahayakan'],
  ['kolom', kelas(10, 7, 0, 0, 3), 'membahayakan'],
  ['kolom', kelas(10, 9, 0, 0, 0, 1), 'tidak-membahayakan'],
  ['kolom', kelas(10, 8, 0, 0, 0, 2), 'membahayakan'],
  ['balok', kelas(10, 9, 0, 0, 0, 0, 1), 'membahayakan'],
  ['balok', kelas(10, 0, 0, 0, 0, 0, 0, 10), 'tidak-membahayakan'],
  ['atap', kelas(undefined, 71, 0, 0, 29), 'tidak-membahayakan'],
  ['atap', kelas(undefined, 70, 0, 0, 30), 'membahayakan'],
  ['atap', kelas(undefined, 80, 0, 0, 0, 20), 'membahayakan'],
  ['atap', kelas(undefined, 90, 0, 0, 0, 0, 10), 'membahayakan'],
  ['dinding', kelas(undefined, 0, 0, 35, 65), 'tidak-membahayakan'],
  ['dinding', kelas(undefined, 70, 0, 0, 0, 30), 'membahayakan'],
  ['dinding', kelas(undefined, 75, 0, 0, 0, 0, 25), 'membahayakan'],
  ['dinding', kelas(undefined, 76, 0, 0, 0, 0, 24), 'tidak-membahayakan'],
  ['pondasi', { pilihan: 1 }, 'tidak-membahayakan'],
  ['pondasi', { pilihan: 2 }, 'membahayakan'],
  ['pondasi', { pilihan: 6 }, 'tidak-membahayakan'],
  ['plafond', kelas(undefined, 0, 0, 0, 0, 0, 100), null],
])('keselamatan %s %j = %s', (k, i, s) => expect(hit(k, i).keselamatan).toBe(s))

test('komponen membahayakan langsung rusak berat walau nilainya kecil', () => {
  const h = hitungForm({ ...utuh, kolom: kelas(20, 19, 0, 0, 0, 0, 1) })
  expect(h.total).toBeLessThan(0.3)
  expect(h.kesimpulan).toBe('Rusak berat')
  expect(alasanKesimpulan(h)[0]).toBe('Kolom membahayakan keselamatan, sehingga langsung rusak berat.')
})

test('form kosong atau belum pas tidak punya kesimpulan; semua utuh = tidak ada kerusakan', () => {
  expect(hitungForm({})).toMatchObject({ kesimpulan: null, keselamatan: null, total: 0 })
  expect(hitungForm({}).belum).toHaveLength(16)
  expect(hitungForm({ ...utuh, plafond: kelas(undefined, 90) }).kesimpulan).toBeNull()
  expect(hitungForm(utuh)).toMatchObject({ kesimpulan: 'Tidak ada kerusakan', keselamatan: 'aman' })
})

test('keterangan volume dan tombol sisanya tidak rusak', () => {
  expect(teksPeriksa(hit('kolom', {}))).toBe('Isi volume dulu')
  expect(teksPeriksa(hit('kolom', kelas(18, 0, 10, 5)))).toBe('Kurang 3 unit')
  expect(teksPeriksa(hit('atap', kelas(undefined, 0, 60, 45)))).toBe('Lebih 5%')
  expect(teksPeriksa(hit('listrik', {}))).toBe('Belum dipilih')
  expect(sisanyaTidakRusak(def('kolom'), kelas(18, 0, 10, 5)).kelas).toEqual([3, 10, 5, 0, 0, 0, 0])
  expect(sisanyaTidakRusak(def('atap'), kelas(undefined, 0, 60, 45)).kelas).toEqual([0, 60, 45])
})

test('isi dalam m²: persen dihitung dari luas; pindah cara isi tidak mengubah persennya', () => {
  const m = { ...kelas(80, 40, 0, 0, 40), m2: true }
  expect(hit('plafond', m)).toMatchObject({ periksa: 'pas', tingkat: 0.25 })
  expect(teksPeriksa(hit('plafond', { ...m, kelas: [40] }))).toBe('Kurang 40 m²')
  expect(gantiCaraIsi(m, false).kelas).toEqual([50, 0, 0, 50])
  expect(gantiCaraIsi(kelas(undefined, 50, 0, 0, 50), true, 84)).toMatchObject({ m2: true, volume: 84, kelas: [42, 0, 0, 42] })
  expect(hit('lantai', { ...kelas(3, 1, 1, 1), m2: true }).periksa).toBe('pas')
})

test('angka negatif ditolak', () => {
  expect(validasiForm({ kolom: kelas(5, -1) })).toEqual(['Kolom: angka tidak boleh negatif.'])
  expect(validasiForm(ISIAN_CONTOH)).toEqual([])
})
