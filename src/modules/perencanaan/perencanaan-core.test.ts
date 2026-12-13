import { rencanaDana, susunRks } from './perencanaan-core'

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
  expect(judul).toEqual(expect.arrayContaining(['Pekerjaan persiapan', 'Pekerjaan pengecatan', 'Pekerjaan lantai', 'Pekerjaan pasangan dan plesteran']))
  expect(judul).not.toContain('Pekerjaan atap')
  expect(bab[0].poin.join(' ')).toContain('SD Negeri Bantarjati 5')
  expect(bab[0].poin.join(' ')).toContain('120 (seratus dua puluh) hari kalender')
  expect(judul[judul.length - 1]).toBe('Keselamatan dan kesehatan kerja')
})
