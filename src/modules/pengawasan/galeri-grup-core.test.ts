import { grupMinggu, itemPakai, pemakaianFoto, tanggalDalam, tanggalFoto, tanggalPakai } from './galeri-grup-core'

const F = (id: string, o: { diambil?: string | null; laporan?: string | null; dibuat?: string } = {}) =>
  ({ id, diambil_pada: o.diambil === undefined ? '2026-08-05T02:00:00Z' : o.diambil, tanggal_laporan: o.laporan ?? null, dibuat_pada: o.dibuat ?? '2026-08-10T02:00:00Z' })

test('tanggal foto di laporan: tanggal laporan pilihan > tanggal diambil > tanggal unggah (zona perangkat)', () => {
  const tz = process.env.TZ
  process.env.TZ = 'Asia/Jakarta'
  try {
    expect(tanggalFoto(F('a', { laporan: '2026-08-07' }))).toBe('2026-08-07')
    expect(tanggalFoto(F('b', { diambil: '2026-08-04T19:30:00Z' }))).toBe('2026-08-05')
    expect(tanggalFoto(F('c', { diambil: null }))).toBe('2026-08-10')
  } finally { process.env.TZ = tz }
})

test('grup per minggu proyek: minggu terbaru di atas, foto sebelum mulai / tanpa tanggal mulai masuk grup 0', () => {
  const foto = [F('a', { laporan: '2026-08-04' }), F('b', { laporan: '2026-08-12' }), F('c', { laporan: '2026-08-13' }), F('d', { laporan: '2026-07-30' })]
  const g = grupMinggu(foto, '2026-08-03')
  expect(g.map((x) => [x.minggu, x.foto.map((f) => f.id)])).toEqual([[2, ['c', 'b']], [1, ['a']], [0, ['d']]])
  expect(grupMinggu(foto, null).map((x) => x.minggu)).toEqual([0])
})

test('pemakaian foto: laporan harian hanya bila laporannya ada; tanpa keduanya = belum dipakai', () => {
  const f = { diambil_pada: '2026-12-24T03:00:00Z', dibuat_pada: '2026-12-24T03:00:00Z', rab_item_id: null }
  expect(pemakaianFoto(f, new Set())).toEqual([])
  expect(pemakaianFoto(f, new Set(['2026-12-24']))).toEqual(['Harian 24 Des'])
  expect(pemakaianFoto({ ...f, tanggal_laporan: '2026-12-22', rab_item_id: 'i1' }, new Set(['2026-12-22']))).toEqual(['Harian 22 Des', 'Backup volume'])
})

const P = (o: { tanggal?: string; item?: string; cco?: { nomor: string; tanggal: string } }) =>
  ({ id: Math.random().toString(), tanggal: o.tanggal ?? null, rab_item_id: o.item ?? null, cco_id: o.cco ? 'c1' : null, cco: o.cco ?? null })

test('satu foto di beberapa laporan: semua tanggal, item, dan CCO terbaca tanpa dobel', () => {
  const f = { ...F('a', { laporan: '2026-08-05' }), rab_item_id: 'i1',
    pakai: [P({ tanggal: '2026-08-13' }), P({ tanggal: '2026-08-05' }), P({ tanggal: '2026-08-07' }), P({ item: 'i2' }), P({ item: 'i1' }), P({ cco: { nomor: 'CCO-01', tanggal: '2026-08-20' } }), P({ cco: { nomor: ' ', tanggal: '2026-08-21' } })] }
  expect(tanggalPakai(f)).toEqual(['2026-08-05', '2026-08-07', '2026-08-13'])
  expect(itemPakai(f)).toEqual(['i1', 'i2'])
  expect(pemakaianFoto(f, new Set(['2026-08-05', '2026-08-13']))).toEqual(['Harian 5 Agu', 'Harian 13 Agu', 'Backup volume (2 item)', 'CCO-01', 'CCO 21 Agu'])
  expect(grupMinggu([f], '2026-08-03').map((x) => x.minggu)).toEqual([2, 1])
  expect(tanggalDalam(f, '2026-08-01', '2026-08-31')).toBe('2026-08-05')
  expect(tanggalDalam(f, '2026-08-10', '2026-08-16')).toBe('2026-08-13')
  expect(tanggalDalam(f, '2026-09-01', '2026-09-30')).toBeNull()
})
