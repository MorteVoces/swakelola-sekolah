import { hitungCashflow, namaBulan, rencanaTerbuka, tambahBulan, type RencanaUang } from './cashflow-core'
import type { UangTl } from './uang-tl-core'

const U = (tanggal: string, jenis: 'masuk' | 'keluar', nominal: number, rencana_id: string | null = null) => ({ id: tanggal + jenis, proyek_id: 'a', tanggal, jenis, nominal, uraian: '', pihak: '', bukti_path: null, bukti_nama: '', rencana_id, dibuat_oleh: null, dibuat_pada: '' }) as UangTl
const R = (id: string, tanggal: string, jenis: 'masuk' | 'keluar', nominal: number): RencanaUang => ({ id, proyek_id: 'a', tanggal, jenis, nominal, uraian: id, pihak: '', dibuat_oleh: null, dibuat_pada: '' })
const HARI = '2026-12-24'

test('rencana yang sudah punya catatan tidak dihitung lagi', () => {
  expect(rencanaTerbuka([R('b', '2027-02-01', 'masuk', 1), R('a', '2027-01-01', 'masuk', 1), R('c', '2027-01-01', 'masuk', 1)], [U('2026-12-20', 'masuk', 1, 'c')]).map((r) => r.id)).toEqual(['a', 'b'])
})

test('per bulan: sisa berjalan dari catatan lama, catatan bulan ini, dan rencana', () => {
  const c = hitungCashflow([U('2026-11-05', 'masuk', 10), U('2026-12-02', 'keluar', 4)], [R('x', '2026-12-10', 'keluar', 1), R('y', '2027-01-15', 'masuk', 7), R('z', '2027-04-01', 'keluar', 2)], HARI)
  expect(c.sekarang).toBe(6)
  expect(c.bulan).toEqual([
    { bulan: '2026-12', masuk: 0, keluar: 5, sisa: 5 }, { bulan: '2027-01', masuk: 7, keluar: 0, sisa: 12 },
    { bulan: '2027-02', masuk: 0, keluar: 0, sisa: 12 }, { bulan: '2027-03', masuk: 0, keluar: 0, sisa: 12 }, { bulan: '2027-04', masuk: 0, keluar: 2, sisa: 10 },
  ])
  expect(c.kurang).toBeNull()
})

test('kekurangan di tengah bulan tetap ketahuan walau akhir bulannya cukup', () => {
  const c = hitungCashflow([U('2026-12-01', 'masuk', 5)], [R('k', '2027-01-05', 'keluar', 8), R('k2', '2027-01-06', 'keluar', 1), R('m', '2027-01-20', 'masuk', 10)], HARI)
  expect(c.bulan[1].sisa).toBe(6)
  expect(c.kurang).toEqual({ sejak: '2027-01-05', terbesar: 4 })
  expect(hitungCashflow([U('2026-12-01', 'keluar', 3)], [], HARI).kurang).toEqual({ sejak: HARI, terbesar: 3 })
})

test('kosong tetap menampilkan tiga bulan; rencana terlalu jauh diberi tahu jumlahnya', () => {
  expect(hitungCashflow([], [], HARI).bulan.map((b) => b.bulan)).toEqual(['2026-12', '2027-01', '2027-02'])
  const jauh = hitungCashflow([], [R('x', '2062-01-01', 'masuk', 1)], HARI)
  expect([jauh.bulan.length, jauh.sisaRencana]).toEqual([24, 1])
})

test('tanggal bulan berikutnya tidak melompat', () => {
  expect([tambahBulan('2027-01-31', 1), tambahBulan('2026-12-15', 1), tambahBulan('2027-01-31', 0)]).toEqual(['2027-02-28', '2027-01-15', '2027-01-31'])
  expect(namaBulan('2027-01')).toBe('Januari 2027')
})
