import { deviasiBackup, statusCco, volumeSegmen, volumeBackup, ringkasCcoTabel, hitungRumus, rumusDariSegmen } from './backup-core'

test('volume segmen = Jml × P × L × T × Koef; isian kosong dihitung 1; tanpa Jml/P/L/T = 0', () => {
  expect(volumeSegmen({ qty: 2, p: 3, l: 4, t: null, koef: null })).toBe(24)
  expect(volumeSegmen({ qty: null, p: 12, l: null, t: null, koef: 0.617 })).toBeCloseTo(7.404, 6)
  expect(volumeSegmen({ qty: null, p: null, l: null, t: null, koef: 5 })).toBe(0)
  expect(volumeSegmen({ qty: 0, p: 3, l: null, t: null, koef: null })).toBe(0)
})

test('volume backup: jumlah segmen (4 desimal); tanpa segmen memakai volume kontrak/RAB', () => {
  expect(volumeBackup(10, [{ qty: 1, p: 2.5, l: null, t: null, koef: null }, { qty: 1, p: 3.25, l: null, t: null, koef: null }])).toEqual({ volume: 5.75, dariSegmen: true })
  expect(volumeBackup(10, [])).toEqual({ volume: 10, dariSegmen: false })
  expect(deviasiBackup(10, 5.75)).toBe(-4.25)
})

test('status baris CCO: tetap, tambah, kurang, dihapus, baru', () => {
  expect(statusCco({ baru: false, kontrak: 10, cco: 10 })).toBe('tetap')
  expect(statusCco({ baru: false, kontrak: 10, cco: 12 })).toBe('tambah')
  expect(statusCco({ baru: false, kontrak: 10, cco: 4 })).toBe('kurang')
  expect(statusCco({ baru: false, kontrak: 10, cco: 0 })).toBe('dihapus')
  expect(statusCco({ baru: true, kontrak: 0, cco: 3 })).toBe('baru')
})

test('ringkasan tabel CCO: nilai kontrak, nilai CCO, persen perubahan, jenis (CCO nilai tetap / Addendum) dan peringatan >10%', () => {
  const r = ringkasCcoTabel([
    { baru: false, kontrak: 10, cco: 12, harga: 100_000 },
    { baru: false, kontrak: 5, cco: 4, harga: 200_000 },
    { baru: false, kontrak: 1, cco: 1, harga: 1_000_000 },
  ])
  expect(r).toMatchObject({ nilaiKontrak: 3_000_000, nilaiCco: 3_000_000, tambah: 200_000, kurang: 200_000, bersih: 0, jenis: 'cco', lebih10: false })
  const r2 = ringkasCcoTabel([{ baru: false, kontrak: 10, cco: 10, harga: 100_000 }, { baru: true, kontrak: 0, cco: 2, harga: 100_000 }])
  expect(r2).toMatchObject({ nilaiKontrak: 1_000_000, nilaiCco: 1_200_000, bersih: 200_000, persen: 20, jenis: 'addendum', lebih10: true })
})

test('peringatan 10% dihitung kumulatif terhadap kontrak awal (sebelum CCO apa pun)', () => {
  // CCO lama sudah menambah 8% (100 → 108); usulan baru 108 → 113: per-CCO 4,63%, kumulatif 13%
  const r = ringkasCcoTabel([{ baru: false, kontrak: 108, cco: 113, harga: 1000, asli: 100 }])
  expect(r.persen).toBeCloseTo(4.63, 2)
  expect(r.persenKumulatif).toBe(13)
  expect(r.lebih10).toBe(true)
})

describe('hitungRumus (perhitungan volume ala Excel)', () => {
  test('koma desimal, × + dan kurung', () => {
    expect(hitungRumus('6,97 × 8,12 + 0,232 × 3,335')).toEqual({ nilai: 57.3701, salah: false })
    expect(hitungRumus('(9,461 × 2,495) + (12,131 × 5,625)')).toEqual({ nilai: 91.8421, salah: false })
  })
  test('x, *, :, / dan tanda = di depan; titik sebagai desimal bila tanpa koma', () => {
    expect(hitungRumus('= 2 x 3 * 1.5')).toEqual({ nilai: 9, salah: false })
    expect(hitungRumus('10 : 4')).toEqual({ nilai: 2.5, salah: false })
    expect(hitungRumus('10 / 4 - 0,5')).toEqual({ nilai: 2, salah: false })
  })
  test('angka dengan pemisah ribuan dan koma: 1.234,5', () => {
    expect(hitungRumus('1.234,5 × 2')).toEqual({ nilai: 2469, salah: false })
  })
  test('kosong = belum dihitung; huruf atau operator menggantung = salah', () => {
    expect(hitungRumus('  ')).toEqual({ nilai: null, salah: false })
    expect(hitungRumus('6,97 × abc')).toEqual({ nilai: null, salah: true })
    expect(hitungRumus('6,97 ×')).toEqual({ nilai: null, salah: true })
    expect(hitungRumus('(2 + 3')).toEqual({ nilai: null, salah: true })
    expect(hitungRumus('4 : 0')).toEqual({ nilai: null, salah: true })
  })
  test('nilai negatif tidak boleh jadi volume', () => {
    expect(hitungRumus('2 - 5')).toEqual({ nilai: null, salah: true })
  })
})

describe('rumusDariSegmen (data lama Jml × P × L × T × Koef jadi rumus)', () => {
  test('rumus tersimpan dipakai apa adanya', () => {
    expect(rumusDariSegmen([{ qty: 57.37, p: null, l: null, t: null, koef: null, rumus: '6,97 × 8,12 + 0,774' }])).toBe('6,97 × 8,12 + 0,774')
  })
  test('segmen lama: isian yang ada dikalikan, antar segmen dijumlah', () => {
    expect(rumusDariSegmen([
      { qty: 1, p: 10, l: 3, t: null, koef: null },
      { qty: 2, p: 1.5, l: null, t: null, koef: 0.617 },
    ])).toBe('1 × 10 × 3 + 2 × 1,5 × 0,617')
  })
  test('tanpa segmen = kosong', () => {
    expect(rumusDariSegmen([])).toBe('')
  })
})
