import { grupMinggu, tanggalFoto, pemakaianFoto } from './galeri-grup-core'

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
