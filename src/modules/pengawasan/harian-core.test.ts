import { daftarMingguHarian, kelengkapanHarian } from './harian-core'

test('daftar minggu: periode, hari terisi, rencana/realisasi kumulatif, deviasi, status', () => {
  const m = daftarMingguHarian({
    mulai: '2026-08-03', nMinggu: 3, hariIni: '2026-08-12',
    tanggalLaporan: ['2026-08-03', '2026-08-04', '2026-08-11'], rencana: [10, 40, 100], realisasi: [12, 30, 30],
  })
  expect(m).toEqual([
    { minggu: 1, mulai: '2026-08-03', selesai: '2026-08-09', hari: 2, rencana: 10, realisasi: 12, deviasi: 2, status: 'selesai' },
    { minggu: 2, mulai: '2026-08-10', selesai: '2026-08-16', hari: 1, rencana: 40, realisasi: 30, deviasi: -10, status: 'berjalan' },
    { minggu: 3, mulai: '2026-08-17', selesai: '2026-08-23', hari: 0, rencana: 100, realisasi: null, deviasi: null, status: 'akan' },
  ])
})

test('kelengkapan laporan: tenaga, kegiatan, cuaca, foto per tanggal', () => {
  expect(kelengkapanHarian({ tenaga: 10, kegiatan: 3, cuaca: true, foto: 2 })).toEqual({ lengkap: true, kurang: [] })
  expect(kelengkapanHarian({ tenaga: 0, kegiatan: 0, cuaca: false, foto: 0 })).toEqual({ lengkap: false, kurang: ['tenaga', 'kegiatan', 'cuaca', 'foto'] })
})

test('status minggu ini untuk pengawas: minggu berjalan dan apakah sudah ada laporan di minggu itu', async () => {
  const { statusMingguIni } = await import('./harian-core')
  expect(statusMingguIni({ tanggalMulai: '2027-01-04', durasiHari: 120, hariIni: '2027-02-15', tanggalLaporan: ['2027-02-16'] }))
    .toEqual({ minggu: 7, nMinggu: 18, sudahDiisi: true })
  expect(statusMingguIni({ tanggalMulai: '2027-01-04', durasiHari: 120, hariIni: '2027-02-15', tanggalLaporan: ['2027-02-12'] })?.sudahDiisi).toBe(false)
  expect(statusMingguIni({ tanggalMulai: null, durasiHari: 120, hariIni: '2027-02-15', tanggalLaporan: [] })).toBeNull()
  expect(statusMingguIni({ tanggalMulai: '2027-03-01', durasiHari: 120, hariIni: '2027-02-15', tanggalLaporan: [] })).toBeNull()
  expect(statusMingguIni({ tanggalMulai: '2027-01-04', durasiHari: 14, hariIni: '2027-03-15', tanggalLaporan: [] })?.minggu).toBe(2)
})
