import { grupMinggu, tanggalFoto } from './galeri-grup-core'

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
