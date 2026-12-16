import { daftarTabCetak, dokumenTab, urlBundel } from './cetak-core'

const periode = { tanggal: '2026-08-03', minggu: 2, bulan: '2026-08', cco: [{ id: 'c1', nomor: 'CCO-01', status: 'disetujui' as const }] }

test('tab cetak per peran: perencana Perencanaan; pengawas Harian/Mingguan/Bulanan/Akhir/Surat; admin Bulanan/Surat/Keuangan; TL & intip semua', () => {
  expect(daftarTabCetak({ teamLeader: false, jabatan: ['perencana'] })).toEqual(['perencanaan'])
  expect(daftarTabCetak({ teamLeader: false, jabatan: ['pengawas'] })).toEqual(['harian', 'mingguan', 'bulanan', 'akhir', 'surat'])
  expect(daftarTabCetak({ teamLeader: false, jabatan: ['admin'] })).toEqual(['bulanan', 'surat', 'keuangan'])
  const semua = ['perencanaan', 'harian', 'mingguan', 'bulanan', 'akhir', 'surat', 'keuangan']
  expect(daftarTabCetak({ teamLeader: true, jabatan: [] })).toEqual(semua)
  expect(daftarTabCetak({ teamLeader: false, jabatan: ['perencana'], intip: true })).toEqual(semua)
})

test('dokumen per tab memakai periode terpilih; kerusakan opsional; CCO per nomor', () => {
  const pr = dokumenTab('perencanaan', periode, { kerusakan: false })
  expect(pr.map((d) => d.path)).toEqual(['cetak/rab', 'cetak/boq', 'cetak/rks', 'cetak/rpd', 'cetak/rpd-mingguan', 'cetak/kurva-s', 'cetak/kurva-s?templat=klasik', 'cetak/papan-nama'])
  expect(dokumenTab('perencanaan', periode, { kerusakan: true }).map((d) => d.path)).toContain('cetak/kerusakan')
  expect(dokumenTab('harian', periode).map((d) => d.path)).toEqual(['cetak/harian/2026-08-03'])
  expect(dokumenTab('harian', { ...periode, tanggal: '' })).toEqual([])
  expect(dokumenTab('mingguan', periode).map((d) => d.path)).toEqual(['cetak/mingguan/2', 'cetak/mingguan/2/fasilitator'])
  expect(dokumenTab('keuangan', periode).map((d) => d.path)).toEqual([
    'keuangan/cetak/buku/bku/2026-08', 'keuangan/cetak/buku/tunai/2026-08', 'keuangan/cetak/buku/bank/2026-08', 'keuangan/cetak/buku/pajak/2026-08',
    'keuangan/cetak/upah/2026-08', 'keuangan/cetak/material', 'cetak/kebutuhan', 'keuangan/cetak/anggaran', 'keuangan/cetak/lpj',
  ])
  expect(dokumenTab('surat', periode).map((d) => d.label)).toContain('BA CCO CCO-01')
  expect(dokumenTab('akhir', periode).map((d) => d.path)).toEqual(['cetak/pendahuluan', 'cetak/kemajuan-50', 'cetak/akhir-100', 'cetak/kurva-s'])
})

test('URL bundel memuat dokumen terpilih berurutan', () => {
  expect(urlBundel('p1', 'Mingguan', ['cetak/mingguan/2', 'cetak/mingguan/2/fasilitator']))
    .toBe('/proyek/p1/cetak/bundel?judul=Mingguan&d=cetak%2Fmingguan%2F2&d=cetak%2Fmingguan%2F2%2Ffasilitator')
})
