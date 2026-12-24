import { bantuanPerKategori, ccoTerakhir, danaMasukPertama, direktoratPemberi, nilaiAkhirPerMenu } from './sekolah-core'

const menu = [
  { id: 'm2', urutan: 2, kategori: 'rehabilitasi' as const, nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'ruang' },
  { id: 'm1', urutan: 1, kategori: 'persiapan' as const, nama: 'Persiapan', jumlah: 1, satuan: 'ls' },
  { id: 'm3', urutan: 3, kategori: 'bangun_baru' as const, nama: 'Toilet Baru', jumlah: 2, satuan: 'unit' },
]

test('bantuan per kategori: urutan bangun baru, rehabilitasi, perabot, persiapan; nilai per menu; total', () => {
  const r = bantuanPerKategori(menu, new Map([['m1', 5_000_000], ['m2', 120_000_000], ['m3', 80_000_000]]))
  expect(r.kelompok.map((k) => k.label)).toEqual(['Bangunan baru', 'Rehabilitasi', 'Persiapan'])
  expect(r.kelompok[0].baris).toEqual([{ id: 'm3', nama: 'Toilet Baru', jumlah: 2, satuan: 'unit', nilai: 80_000_000 }])
  expect(r.total).toBe(205_000_000)
})

test('dana masuk pertama: transaksi masuk paling awal (dana tahap I)', () => {
  expect(danaMasukPertama([
    { tanggal: '2026-09-10', jenis: 'masuk', nominal: 90_000_000 },
    { tanggal: '2026-08-05', jenis: 'keluar', nominal: 1 },
    { tanggal: '2026-08-07', jenis: 'masuk', nominal: 210_000_000 },
  ])).toEqual({ tanggal: '2026-08-07', nominal: 210_000_000 })
  expect(danaMasukPertama([])).toBeNull()
})

test('CCO terakhir yang disetujui (usulan diabaikan)', () => {
  const c = [
    { id: 'a', tanggal: '2026-09-01', status: 'disetujui' as const, nomor: '01' },
    { id: 'b', tanggal: '2026-10-01', status: 'usulan' as const, nomor: '02' },
    { id: 'c', tanggal: '2026-09-20', status: 'disetujui' as const, nomor: '03' },
  ]
  expect(ccoTerakhir(c)?.id).toBe('c')
  expect(ccoTerakhir([c[1]])).toBeNull()
})

test('nilai akhir per menu = nilai RAB ± perubahan CCO disetujui; pekerjaan baru CCO terpisah', () => {
  const item = [{ id: 'i1', menu_id: 'm2', jumlah: 100_000_000n }, { id: 'i2', menu_id: 'm2', jumlah: 20_000_000n }, { id: 'i3', menu_id: 'm3', jumlah: 80_000_000n }]
  const cco = [{ id: 'a', tanggal: '2026-09-01', status: 'disetujui' as const }, { id: 'b', tanggal: '2026-09-05', status: 'usulan' as const }]
  const ccoItem = [
    { cco_id: 'a', rab_item_id: 'i1', volume_semula: 10, volume_menjadi: 9, harga_satuan: 1_000_000 },
    { cco_id: 'a', rab_item_id: null, volume_semula: 0, volume_menjadi: 2, harga_satuan: 750_000 },
    { cco_id: 'b', rab_item_id: 'i3', volume_semula: 1, volume_menjadi: 5, harga_satuan: 80_000_000 },
  ]
  const r = nilaiAkhirPerMenu(item, cco, ccoItem)
  expect(r.perMenu.get('m2')).toBe(119_000_000)
  expect(r.perMenu.get('m3')).toBe(80_000_000)
  expect(r.pekerjaanBaru).toBe(1_500_000)
  expect(r.total).toBe(200_500_000)
})

test('direktorat pemberi bantuan per jenjang', () => {
  expect(direktoratPemberi('SD')).toBe('Direktorat Sekolah Dasar')
  expect(direktoratPemberi('SMP')).toBe('Direktorat Sekolah Menengah Pertama')
  expect(direktoratPemberi('SMA')).toBe('Direktorat Sekolah Menengah Atas')
  expect(direktoratPemberi('SLB')).toBe('Direktorat Pendidikan Khusus dan Pendidikan Layanan Khusus')
  expect(direktoratPemberi('TK-PAUD')).toBe('Direktorat Pendidikan Anak Usia Dini')
})
