import { masaPelaksanaan, rencanaDana, romawi, susunRpd, susunRks } from './perencanaan-core'

test('RPD: bobot rencana per minggu × total RAB, kumulatif, sisa pembulatan masuk minggu terakhir', () => {
  const r = rencanaDana([10, 35, 35, 100], 1_000_001, '2026-08-03')
  expect(r.map((x) => x.minggu)).toEqual([1, 2, 3, 4])
  expect(r.map((x) => x.bobot)).toEqual([10, 25, 0, 65])
  expect(r.map((x) => x.nilai)).toEqual([100_000, 250_000, 0, 650_001])
  expect(r[3].kumulatif).toBe(1_000_001)
  expect(r[0]).toMatchObject({ mulai: '2026-08-03', selesai: '2026-08-09' })
})

test('RKS: syarat umum dari data proyek dan syarat teknis hanya untuk jenis pekerjaan yang ada di RAB', () => {
  const bab = susunRks(
    { nama_sekolah: 'SD Negeri Bantarjati 5', alamat: 'Jl. Bantarjati', kabupaten: 'Kota Bogor', tahun_anggaran: 2026, durasi_hari: 120, nilai_bantuan: 300_000_000 },
    ['Pembersihan lokasi dan pemasangan papan nama', 'Pengecatan dinding interior', 'Pemasangan keramik lantai 40x40', 'Pasangan bata merah 1:4'],
  )
  const judul = bab.map((b) => b.judul)
  expect(judul.slice(0, 2)).toEqual(['Syarat umum', 'Syarat administrasi dan pelaporan'])
  expect(judul).toEqual(expect.arrayContaining(['Pekerjaan persiapan', 'Pekerjaan pengecatan', 'Pekerjaan lantai', 'Pekerjaan dinding']))
  expect(judul).not.toContain('Pekerjaan atap')
  expect(bab[0].poin.join(' ')).toContain('SD Negeri Bantarjati 5')
  expect(bab[0].poin.join(' ')).toContain('120 (seratus dua puluh) hari kalender')
  expect(judul[judul.length - 1]).toBe('Keselamatan dan kesehatan kerja')
})

const MENU = [
  { id: 'm1', urutan: 1, kategori: 'rehabilitasi' as const, nama: 'Rehabilitasi Ruang Kelas beserta Perabotnya (2 Ruang)', jumlah: 2, satuan: 'ruang' },
  { id: 'm2', urutan: 2, kategori: 'rehabilitasi' as const, nama: 'Rehabilitasi Toilet beserta Sanitasinya', jumlah: 30, satuan: 'm²' },
  { id: 'm3', urutan: 3, kategori: 'perabot' as const, nama: 'Meja kursi siswa', jumlah: 1, satuan: 'Ls' },
  { id: 'm0', urutan: 0, kategori: 'persiapan' as const, nama: 'Persiapan', jumlah: 1, satuan: 'Ls' },
]

test('RPD penggunaan dana: A fisik per menu (volume dari pengaturan, harga satuan = jumlah/volume), B % × A, C mebelair, dibulatkan ke ribuan', () => {
  const nilai = new Map([['m1', 264_930_057], ['m2', 95_980_043], ['m3', 10_000_000], ['m0', 5_000_000]])
  const r = susunRpd({
    menu: MENU, nilai,
    pengaturan: { persen_perencanaan: 2.28, persen_pengawasan: 2.75, persen_pengelolaan: 3.1 },
    rpdMenu: [{ menu_id: 'm1', volume: 112, satuan: 'm²', mebelair: 39_475_060 }],
  })
  expect(r.a.map((x) => [x.no, x.uraian, x.volume, x.satuan, x.jumlah])).toEqual([
    ['I', 'Persiapan', 1, 'Ls', 5_000_000],
    ['II', 'Rehabilitasi Ruang Kelas beserta Perabotnya (2 Ruang)', 112, 'm²', 264_930_057],
    ['III', 'Rehabilitasi Toilet beserta Sanitasinya', 30, 'm²', 95_980_043],
  ])
  expect(r.a[1].hargaSatuan).toBeCloseTo(2_365_446.94, 2)
  expect(r.subA).toBe(365_910_100)
  expect(r.b.map((x) => [x.uraian, x.jumlah])).toEqual([
    ['BIAYA PERENCANAAN (2,28%)', Math.round(365_910_100 * 0.0228)],
    ['BIAYA PENGAWASAN (2,75%)', Math.round(365_910_100 * 0.0275)],
    ['BIAYA PENGELOLAAN (3,10%)', Math.round(365_910_100 * 0.031)],
  ])
  expect(r.c.map((x) => [x.no, x.uraian, x.jumlah])).toEqual([
    ['I', 'Mebelair - Rehabilitasi Ruang Kelas beserta Perabotnya (2 Ruang)', 39_475_060],
    ['II', 'Meja kursi siswa', 10_000_000],
  ])
  expect(r.total).toBe(r.subA + r.subB + r.subC)
  expect(r.dibulatkan).toBe(Math.floor(r.total / 1000) * 1000)
})

test('RPD tanpa pengaturan: persen bawaan 2,28/2,75/3,10 dan volume dari menu RAB', () => {
  const r = susunRpd({ menu: MENU.slice(0, 1), nilai: new Map([['m1', 1_000_000]]), pengaturan: null, rpdMenu: [] })
  expect(r.a[0]).toMatchObject({ volume: 2, satuan: 'ruang', hargaSatuan: 500_000 })
  expect(r.b.map((x) => x.persen)).toEqual([2.28, 2.75, 3.1])
  expect(r.c).toEqual([])
})

test('masa pelaksanaan dan angka romawi', () => {
  expect(masaPelaksanaan(84)).toBe('3 BULAN (84 HARI KALENDER)')
  expect(masaPelaksanaan(120)).toBe('4 BULAN (120 HARI KALENDER)')
  expect(masaPelaksanaan(null)).toBe('')
  expect([1, 4, 9, 14].map(romawi)).toEqual(['I', 'IV', 'IX', 'XIV'])
})

test('RKS tertaut item RAB: satu bab per kelompok, lingkup = uraian RAB tanpa duplikat antar ruang', () => {
  const bab = susunRks(
    { nama_sekolah: 'SDN 1', alamat: null, kabupaten: null, tahun_anggaran: 2026, durasi_hari: 84, nilai_bantuan: 1 },
    [
      { uraian: 'Pengecatan tembok lama interior', kelompok: '' },
      { uraian: 'Pengecatan tembok lama  Interior', kelompok: '' },
      { uraian: 'Pemasangan atap genteng', kelompok: '' },
      { uraian: 'Instalasi CCTV', kelompok: 'Pekerjaan keamanan' },
    ],
  )
  const cat = bab.find((b) => b.judul === 'Pekerjaan pengecatan')!
  expect(cat.lingkup).toEqual(['Pengecatan tembok lama interior'])
  expect(cat.poin.length).toBeGreaterThan(0)
  const aman = bab.find((b) => b.judul === 'Pekerjaan keamanan')!
  expect(aman.lingkup).toEqual(['Instalasi CCTV'])
  expect(aman.poin[0]).toMatch(/gambar, RAB/)
  expect(bab.filter((b) => b.judul === 'Pekerjaan pengecatan')).toHaveLength(1)
})
