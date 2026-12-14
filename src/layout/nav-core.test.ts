import { aksiCepat, menuDock, pindahProyek, proyekDariPath, tabAktif } from './nav-core'

test('id proyek diambil dari rute proyek (bukan /proyek/baru)', () => {
  expect(proyekDariPath('/proyek/abc/harian')).toBe('abc')
  expect(proyekDariPath('/proyek/abc')).toBe('abc')
  expect(proyekDariPath('/proyek/baru')).toBeNull()
  expect(proyekDariPath('/pustaka')).toBeNull()
})

test('tab dock yang aktif mengikuti halaman', () => {
  const t = (s: string) => tabAktif(`/proyek/p1${s}`)
  expect([t(''), t('/info')]).toEqual(['dashboard', 'dashboard'])
  expect([t('/rab'), t('/kebutuhan'), t('/jadwal'), t('/kerusakan'), t('/cetak/rks')]).toEqual(['rab', 'rab', 'rab', 'rab', 'rab'])
  expect([t('/harian'), t('/galeri'), t('/galeri/peta'), t('/cetak/harian/2026-09-01')]).toEqual(['harian', 'harian', 'harian', 'harian'])
  expect([t('/mc0'), t('/cco'), t('/cetak/cco/c1'), t('/cetak/mc0')]).toEqual(['kontrak', 'kontrak', 'kontrak', 'kontrak'])
  expect([t('/keuangan'), t('/keuangan/cetak'), t('/pbj/x')]).toEqual(['keuangan', 'keuangan', 'keuangan'])
  expect([t('/laporan'), t('/cetak/sekolah/bast/p2sp'), t('/cetak/mingguan/3')]).toEqual(['cetak', 'cetak', 'cetak'])
  expect(tabAktif('/pustaka')).toBeNull()
  expect(tabAktif('/proyek/p1/halaman-tak-ada')).toBeNull()
})

test('menu dock: urutan Rumpaka dengan submenu; semua halaman proyek terjangkau', () => {
  const m = menuDock('p1')
  expect(m.map((x) => x.label)).toEqual(['RAB', 'Harian', 'Kontrak', 'Keuangan', 'Dashboard', 'Cetak'])
  const tujuan = m.flatMap((x) => (x.sub ? x.sub.map((s) => s.ke) : [x.ke]))
  for (const ke of ['/rab', '/kebutuhan', '/jadwal', '/kerusakan', '/harian', '/galeri', '/mc0', '/cco', '/keuangan', '/pbj', '/keuangan/cetak', '/laporan'])
    expect(tujuan).toContain(`/proyek/p1${ke}`)
  expect(m.find((x) => x.label === 'Dashboard')?.ke).toBe('/proyek/p1')
})

test('tombol + mengikuti jabatan: pengawas isi harian, admin catat transaksi, perencana RAB', () => {
  expect(aksiCepat({ teamLeader: false, jabatan: ['pengawas'] }, 'p1')).toEqual({ label: 'Isi laporan harian hari ini', ke: '/proyek/p1/harian?isi=hari-ini' })
  expect(aksiCepat({ teamLeader: false, jabatan: ['admin'] }, 'p1')).toEqual({ label: 'Catat transaksi', ke: '/proyek/p1/keuangan' })
  expect(aksiCepat({ teamLeader: false, jabatan: ['perencana'] }, 'p1')).toEqual({ label: 'Buka RAB', ke: '/proyek/p1/rab' })
  expect(aksiCepat({ teamLeader: true, jabatan: [] }, 'p1')).toEqual({ label: 'Isi laporan harian hari ini', ke: '/proyek/p1/harian?isi=hari-ini' })
  expect(aksiCepat({ teamLeader: false, jabatan: [] }, 'p1')).toEqual({ label: 'Lihat laporan harian', ke: '/proyek/p1/harian' })
})

test('ganti proyek: tetap di halaman sejenis; halaman dengan id rincian kembali ke halaman induknya', () => {
  expect(pindahProyek('/proyek/a/harian', 'b')).toBe('/proyek/b/harian')
  expect(pindahProyek('/proyek/a', 'b')).toBe('/proyek/b')
  expect(pindahProyek('/proyek/a/pbj/123', 'b')).toBe('/proyek/b/pbj')
  expect(pindahProyek('/proyek/a/keuangan/cetak/kuitansi/t1', 'b')).toBe('/proyek/b/keuangan')
  expect(pindahProyek('/proyek/a/cetak/sekolah/bast/p2sp', 'b')).toBe('/proyek/b/laporan')
  expect(pindahProyek('/proyek/a/cetak/harian/2026-09-01', 'b')).toBe('/proyek/b/harian')
  expect(pindahProyek('/proyek/a/cetak/rab', 'b')).toBe('/proyek/b/rab')
  expect(pindahProyek('/proyek/a/cetak/cco/c1', 'b')).toBe('/proyek/b/cco')
  expect(pindahProyek('/proyek/a/cetak/mc0', 'b')).toBe('/proyek/b/mc0')
  expect(pindahProyek('/pustaka', 'b')).toBe('/proyek/b')
})
