import { segmenDariRab, statusUkur, deviasiBackup, statusCco, volumeSegmen, volumeBackup, ringkasCcoTabel, hitungRumus, barisDariSegmen, hitungBaris, hitungSemuaBaris, KOEFISIEN_BESI, namaBerikut, segmenDariBaris, teksBaris, petunjukHitung } from './backup-core'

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

describe('baris perhitungan', () => {
  const lama = { qty: null, p: null, l: null, t: null, koef: null }
  test('segmen tersimpan jadi baris; segmen lama jadi satu rumus per segmen; tanpa segmen = kosong', () => {
    expect(barisDariSegmen([{ ...lama, qty: 57.37, rumus: '6,97 × 8,12 + 0,774' }, { ...lama, label: 'L2', qty: 54, koef: 0.617, rumus: '12 × 4,5' }]))
      .toEqual([{ nama: 'B1', rumus: '6,97 × 8,12 + 0,774', koef: null }, { nama: 'L2', rumus: '12 × 4,5', koef: '0,617' }])
    expect(barisDariSegmen([{ ...lama, qty: 1, p: 10, l: 3 }, { ...lama, qty: 2, p: 1.5, koef: 0.617 }]))
      .toEqual([{ nama: 'B1', rumus: '1 × 10 × 3', koef: null }, { nama: 'B2', rumus: '2 × 1,5 × 0,617', koef: null }])
    expect(barisDariSegmen([])).toEqual([])
  })
  test('total = jumlah baris; baris kosong dilewati; semua kosong = belum dihitung', () => {
    expect(hitungSemuaBaris([{ nama: '', rumus: '10 × 2', koef: null }, { nama: '', rumus: '', koef: null }, { nama: '', rumus: '12 × 4,5', koef: '0,617' }])).toEqual({ nilai: 53.318, salah: false })
    expect(hitungSemuaBaris([{ nama: '', rumus: '', koef: null }, { nama: '', rumus: '', koef: '' }])).toEqual({ nilai: null, salah: false })
    expect(hitungSemuaBaris([{ nama: '', rumus: '10', koef: null }, { nama: '', rumus: '2 ×', koef: null }])).toEqual({ nilai: null, salah: true })
  })
  test('besi: koefisien kosong, nol, atau panjang kosong ditandai', () => {
    expect(hitungBaris({ nama: '', rumus: '12', koef: '' }).galatKoef).toMatch(/Pilih besi/)
    expect(hitungBaris({ nama: '', rumus: '12', koef: '0' }).galatKoef).toMatch(/lebih dari 0/)
    expect(hitungBaris({ nama: '', rumus: '', koef: '0,617' }).galatRumus).toMatch(/panjang besi/)
  })
  test('simpan lalu muat lagi menghasilkan baris yang sama', () => {
    const b = [{ nama: 'L1', rumus: '10 × 2', koef: null }, { nama: 'P1', rumus: '12 × 4,5 + 3', koef: '1,042' }]
    expect(barisDariSegmen(segmenDariBaris(b))).toEqual(b)
    expect(teksBaris(b[1])).toBe('(12 × 4,5 + 3) m × 1,042 kg/m')
  })
  test('nama baris baru melanjutkan nama terakhir dan tidak kembar', () => {
    const b = (...nama: string[]) => nama.map((n) => ({ nama: n, rumus: '1', koef: null }))
    expect(namaBerikut(b('B1'))).toBe('B2')
    expect(namaBerikut(b('B1', 'L1'))).toBe('L2')
    expect(namaBerikut(b('P1', 'P2', 'P1'))).toBe('P3')
    expect(namaBerikut(b('Dinding depan'))).toBe('B1')
    expect(namaBerikut(b('B1', 'Dinding depan'))).toBe('B2')
  })
  test('koefisien besi = 0,006165 × diameter² (berat jenis baja 7.850 kg/m³)', () => {
    for (const { nama, koef } of KOEFISIEN_BESI) expect(Math.abs(koef - 0.006165 * Number(nama.match(/\d+/)![0]) ** 2)).toBeLessThan(0.002)
  })
})

test('status ukur: belum ada segmen, sama dengan kontrak, atau beda', () => {
  const S = (qty: number) => ({ qty, p: null, l: null, t: null, koef: null })
  expect(statusUkur(10, [])).toBe('belum')
  expect(statusUkur(10, [S(4), S(6)])).toBe('sesuai')
  expect(statusUkur(10, [S(9)])).toBe('beda')
})

test('ukuran dari RAB: segmen rencana disalin; tanpa segmen memakai satu baris sebesar kontrak', () => {
  const r = { label: 'B1', qty: 5, p: null, l: null, t: null, koef: 0.617 }
  expect(segmenDariRab([r, { label: 'B2', qty: 0, p: null, l: null, t: null, koef: null }], 3.085)).toEqual([r])
  expect(segmenDariRab([], 12.5)).toEqual([{ label: 'Volume kontrak', qty: 12.5, p: null, l: null, t: null, koef: null }])
})

test('petunjuk perhitungan mengikuti satuan, apa pun cara menulisnya', () => {
  const isi = (s: string) => petunjukHitung(s).isi
  expect(['m3', 'M3', 'm³'].map(isi)).toEqual(Array(3).fill('Panjang × lebar × tinggi'))
  expect(['m2', 'm²'].map(isi)).toEqual(Array(2).fill('Panjang × lebar'))
  expect(['m', 'm1', "m'", 'm¹'].map(isi)).toEqual(Array(4).fill('Panjang'))
  expect(['kg', 'Ls', 'OH', 'bh', 'unit', ''].map(isi)).toEqual(['Panjang besi (m)', 'Contoh: 1', 'Orang × hari', 'Jumlah', 'Jumlah', 'Contoh: 6,97 × 8,12'])
  for (const s of ['m3', 'm2', 'm1', 'Ls', 'OH', 'bh', '']) expect(hitungRumus(petunjukHitung(s).contoh)).toMatchObject({ salah: false })
})
