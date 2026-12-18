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
  expect([t('/rab'), t('/jadwal'), t('/kerusakan'), t('/cetak/rks')]).toEqual(['rab', 'rab', 'rab', 'rab'])
  expect([t('/harian'), t('/harian/minggu/3'), t('/galeri'), t('/galeri/peta'), t('/cetak/harian/2026-09-01')]).toEqual(['harian', 'harian', 'harian', 'harian', 'harian'])
  expect([t('/mc0'), t('/cco'), t('/backup'), t('/cetak/cco/c1'), t('/cetak/mc0')]).toEqual(['kontrak', 'kontrak', 'kontrak', 'kontrak', 'kontrak'])
  expect([t('/keuangan'), t('/keuangan/cetak'), t('/pbj/x'), t('/kebutuhan'), t('/cetak/kebutuhan'), t('/logistik')]).toEqual(['keuangan', 'keuangan', 'keuangan', 'keuangan', 'keuangan', 'keuangan'])
  expect([t('/laporan'), t('/cetak/sekolah/bast/p2sp'), t('/cetak/mingguan/3')]).toEqual(['cetak', 'cetak', 'cetak'])
  expect(tabAktif('/pustaka')).toBeNull()
  expect(tabAktif('/proyek/p1/halaman-tak-ada')).toBeNull()
})

test('menu dock: urutan Rumpaka dengan submenu; semua halaman proyek terjangkau', () => {
  const m = menuDock('p1')
  expect(m.map((x) => x.label)).toEqual(['RAB', 'Harian', 'Kontrak', 'Keuangan', 'Dashboard', 'Cetak'])
  const tujuan = m.flatMap((x) => (x.sub ? x.sub.map((s) => s.ke) : [x.ke]))
  for (const ke of ['/rab', '/rab/backup', '/kebutuhan', '/jadwal', '/kerusakan', '/harian', '/mc0', '/cco', '/keuangan', '/pbj', '/logistik', '/keuangan/cetak', '/laporan'])
    expect(tujuan).toContain(`/proyek/p1${ke}`)
  expect(m.find((x) => x.label === 'Dashboard')?.ke).toBe('/proyek/p1')
})

const tujuan = (o: Parameters<typeof menuDock>[1]) =>
  menuDock('p1', o).flatMap((x) => (x.sub ? x.sub.map((s) => s.ke) : [x.ke])).map((k) => k.slice('/proyek/p1'.length))

test('galeri tidak lagi di dock (cukup di sidebar)', () => {
  expect(tujuan(undefined)).not.toContain('/galeri')
})

test('menu dock per peran: tiap jabatan hanya melihat pekerjaannya', () => {
  const per = tujuan({ teamLeader: false, jabatan: ['perencana'] })
  expect(per).toEqual(expect.arrayContaining(['/rab', '/jadwal', '/kerusakan', '', '/laporan']))
  for (const k of ['/kebutuhan', '/mc0', '/cco', '/keuangan', '/pbj', '/logistik', '/harian']) expect(per).not.toContain(k)

  const pgw = tujuan({ teamLeader: false, jabatan: ['pengawas'] })
  expect(pgw).toEqual(expect.arrayContaining(['/harian', '/mc0', '/backup', '/cco', '', '/laporan']))
  for (const k of ['/rab', '/kebutuhan', '/keuangan', '/pbj']) expect(pgw).not.toContain(k)

  const adm = tujuan({ teamLeader: false, jabatan: ['admin'] })
  expect(adm).toEqual(expect.arrayContaining(['/keuangan', '/pbj', '/logistik', '/kebutuhan', '/keuangan/cetak', '', '/laporan']))
  for (const k of ['/rab', '/jadwal', '/kerusakan', '/mc0', '/cco', '/harian']) expect(adm).not.toContain(k)

  expect(tujuan({ teamLeader: true, jabatan: [] }).sort()).toEqual(tujuan(undefined).sort())
  expect(tujuan({ teamLeader: false, jabatan: [] })).toEqual(['', '/laporan'])
})

test('menu dock: tab dengan satu isi jadi tautan langsung; dua jabatan = gabungan', () => {
  const m = menuDock('p1', { teamLeader: false, jabatan: ['pengawas'] })
  const h = m.find((x) => x.tab === 'harian')
  expect(h?.ke).toBe('/proyek/p1/harian')
  expect(h?.sub).toBeUndefined()
  const dua = tujuan({ teamLeader: false, jabatan: ['perencana', 'admin'] })
  expect(dua).toEqual(expect.arrayContaining(['/rab', '/keuangan', '/kebutuhan']))
})

test('intip: menu peran lain tampil dengan tanda lihat saja; menu sendiri tanpa tanda', () => {
  const m = menuDock('p1', { teamLeader: false, jabatan: ['perencana'], intip: true })
  expect(m.map((x) => x.tab)).toEqual(['rab', 'harian', 'kontrak', 'keuangan', 'dashboard', 'cetak'])
  const rab = m.find((x) => x.tab === 'rab')!
  expect(rab.sub?.every((s) => !s.lihatSaja)).toBe(true)
  const keu = m.find((x) => x.tab === 'keuangan')!
  expect(keu.sub?.every((s) => s.lihatSaja)).toBe(true)
  expect(m.find((x) => x.tab === 'harian')).toMatchObject({ lihatSaja: true })
  expect(menuDock('p1', { teamLeader: true, jabatan: [], intip: true }).flatMap((x): { lihatSaja?: boolean }[] => x.sub ?? [x]).some((s) => s.lihatSaja)).toBe(false)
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
  expect(pindahProyek('/proyek/a/dokumen', 'b')).toBe('/proyek/b/dokumen')
  expect(pindahProyek('/proyek/a/riwayat', 'b')).toBe('/proyek/b/riwayat')
  expect(pindahProyek('/pustaka', 'b')).toBe('/proyek/b')
})
