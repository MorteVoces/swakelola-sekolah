import { jumlahUang, periksaUang, saringUang, uangPerProyek, type UangTl } from './uang-tl-core'

const U = (id: string, proyek_id: string, jenis: 'masuk' | 'keluar', nominal: number, tanggal: string, uraian = 'x', pihak = ''): UangTl =>
  ({ id, proyek_id, jenis, nominal, tanggal, uraian, pihak, bukti_path: null, bukti_nama: '', dibuat_oleh: 'u', dibuat_pada: `${tanggal}T00:00:00Z` })
const uang = [U('1', 'a', 'masuk', 5_000_000, '2026-11-02', 'Titipan', 'Bendahara'), U('2', 'a', 'keluar', 1_200_000, '2026-12-01', 'Bensin'), U('3', 'b', 'keluar', 300_000, '2026-12-05', 'Fotokopi')]

test('jumlah masuk, keluar, dan sisa; sisa boleh minus', () => {
  expect(jumlahUang(uang)).toEqual({ masuk: 5_000_000, keluar: 1_500_000, sisa: 3_500_000 })
  expect(jumlahUang([uang[2]]).sisa).toBe(-300_000)
})
test('per proyek: proyek tanpa catatan tetap tampil, arsip kosong tidak', () => {
  const r = uangPerProyek([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd', diarsipkan_pada: 'x' }], uang)
  expect(r.map((x) => [x.proyek.id, x.catatan, x.sisa])).toEqual([['a', 2, 3_800_000], ['b', 1, -300_000], ['c', 0, 0]])
})
test('saring proyek, jenis, bulan, kata; terbaru di atas', () => {
  const s = (x: object) => saringUang(uang, { proyek: '', jenis: '', bulan: '', cari: '', ...x }).map((u) => u.id)
  expect(s({})).toEqual(['3', '2', '1'])
  expect(s({ proyek: 'a', jenis: 'keluar' })).toEqual(['2'])
  expect(s({ bulan: '2026-12' })).toEqual(['3', '2'])
  expect(s({ cari: 'bendahara' })).toEqual(['1'])
})
test('isian: galat per kolom, nominal nol ditolak, spasi dirapikan', () => {
  const kosong = { proyek_id: '', tanggal: '', jenis: 'keluar' as const, nominal: '0', uraian: ' ', pihak: '' }
  expect(Object.keys(periksaUang(kosong).galat).sort()).toEqual(['nominal', 'proyek_id', 'tanggal', 'uraian'])
  expect(periksaUang({ proyek_id: 'a', tanggal: '2026-12-01', jenis: 'masuk', nominal: '2500000', uraian: ' DP ', pihak: ' Kepsek ' }).isi)
    .toEqual({ proyek_id: 'a', tanggal: '2026-12-01', jenis: 'masuk', nominal: 2_500_000, uraian: 'DP', pihak: 'Kepsek' })
})
