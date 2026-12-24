import { formatPersen, itemPelaksanaan, ringkasProgres, volumeKontrak } from './ringkas'

const item = (id: string, volume: string, harga: number) => ({
  id, proyek_id: 'p', menu_id: 'm', urutan: 1, ahsp_id: null, uraian: id, satuan: 'm2', volume, harga_manual: harga, dibuat_oleh: null,
})

test('ringkasan: bobot dari harga, progres dari kegiatan harian, deviasi terhadap rencana minggu ini', () => {
  const r = ringkasProgres(
    { item: [item('a', '10', 600), item('b', '4', 1000)], komponen: [] },
    {
      harian: [{ id: 'h1', proyek_id: 'p', tanggal: '2026-08-04', cuaca_pagi: null, cuaca_siang: null, cuaca_sore: null, catatan: '', kendala: '', dibuat_oleh: null }],
      kegiatan: [{ laporan_id: 'h1', rab_item_id: 'a', volume: '5' }],
      jadwal: [{ proyek_id: 'p', rab_item_id: 'a', minggu_mulai: 1, minggu_selesai: 1 }, { proyek_id: 'p', rab_item_id: 'b', minggu_mulai: 2, minggu_selesai: 2 }],
    },
    { tanggal_mulai: '2026-08-03', durasi_hari: 14 },
    '2026-08-05',
  )
  expect(r.total).toBe(10000n)
  expect(r.item.map((i) => i.bobot)).toEqual([60, 40])
  expect(r.progresFisik).toBe(30)
  expect(r.rencana).toEqual([60, 100])
  expect(r.mingguSekarang).toBe(1)
  expect(r.deviasi).toBe(-30)
})

test('persen nol negatif tampil 0%', () => {
  expect(formatPersen(-0)).toBe('0%')
  expect(formatPersen(-0.001)).toBe('0%')
  expect(formatPersen(12.345)).toBe('12,35%')
})

test('I6: ringkasan per tanggal hanya menghitung laporan sampai tanggal itu', () => {
  const lap = (id: string, tanggal: string) => ({ id, proyek_id: 'p', tanggal, cuaca_pagi: null, cuaca_siang: null, cuaca_sore: null, catatan: '', kendala: '', dibuat_oleh: null })
  const r = ringkasProgres(
    { item: [item('a', '10', 1000)], komponen: [] },
    { harian: [lap('h1', '2026-08-04'), lap('h2', '2026-09-10')],
      kegiatan: [{ laporan_id: 'h1', rab_item_id: 'a', volume: '2' }, { laporan_id: 'h2', rab_item_id: 'a', volume: '8' }], jadwal: [] },
    { tanggal_mulai: '2026-08-03', durasi_hari: 60 }, '2026-08-31',
  )
  expect(r.progresFisik).toBe(20)
  expect(r.item[0].realisasi).toBe(2)
})

test('I7: volume kontrak dari CCO disetujui menggantikan volume RAB untuk progres', () => {
  const lap = { id: 'h1', proyek_id: 'p', tanggal: '2026-08-04', cuaca_pagi: null, cuaca_siang: null, cuaca_sore: null, catatan: '', kendala: '', dibuat_oleh: null }
  const r = ringkasProgres({ item: [item('a', '10', 1000)], komponen: [] },
    { harian: [lap], kegiatan: [{ laporan_id: 'h1', rab_item_id: 'a', volume: '8' }], jadwal: [] },
    { tanggal_mulai: '2026-08-03', durasi_hari: 60 }, '2026-08-31', new Map([['a', 8]]))
  expect(r.item[0].progres).toBe(100)
  expect(r.progresFisik).toBe(100)
})

test('I7: volume kontrak memakai CCO disetujui terakhir, usulan diabaikan', () => {
  const v = volumeKontrak(
    [{ id: 'c2', tanggal: '2026-10-01', status: 'disetujui' }, { id: 'c1', tanggal: '2026-09-01', status: 'disetujui' }, { id: 'c3', tanggal: '2026-11-01', status: 'usulan' }],
    [{ cco_id: 'c1', rab_item_id: 'a', volume_menjadi: 12 }, { cco_id: 'c2', rab_item_id: 'a', volume_menjadi: 11 }, { cco_id: 'c3', rab_item_id: 'a', volume_menjadi: 99 }, { cco_id: 'c2', rab_item_id: null, volume_menjadi: 5 }],
  )
  expect([...v]).toEqual([['a', 11]])
})

test('rekap per menu: biaya, bobot, progres menu dan bobot tercapai s.d. minggu lalu & minggu ini', async () => {
  const { rekapPerMenu } = await import('./ringkas')
  const it = (id: string, menu_id: string, jumlah: number, bobot: number, progres: number) =>
    ({ id, menu_id, uraian: id, satuan: 'm2', volume: 1, jumlah: BigInt(jumlah), bobot, realisasi: 0, progres, mulai: 1, selesai: 2 })
  const menu = [{ id: 'm1', nama: 'Persiapan', kategori: 'persiapan' as const, urutan: 1 }, { id: 'm2', nama: 'Ruang Kelas 1', kategori: 'rehabilitasi' as const, urutan: 2 }]
  const lalu = [it('a', 'm1', 100, 10, 100), it('b', 'm2', 600, 60, 0), it('c', 'm2', 300, 30, 0)]
  const ini = [it('a', 'm1', 100, 10, 100), it('b', 'm2', 600, 60, 50), it('c', 'm2', 300, 30, 0)]
  const r = rekapPerMenu(menu, ini, lalu)
  expect(r).toEqual([
    { menu: menu[0], biaya: 100, bobot: 10, progresLalu: 100, progresIni: 100, tercapaiLalu: 10, tercapaiIni: 10 },
    { menu: menu[1], biaya: 900, bobot: 90, progresLalu: 0, progresIni: 33.33, tercapaiLalu: 0, tercapaiIni: 30 },
  ])
})

test('pekerjaan baru dari CCO ikut dihitung: nilai dan bobot mengikuti kontrak setelah CCO', () => {
  const pg = {
    harian: [{ id: 'h1', proyek_id: 'p', tanggal: '2026-08-04', cuaca_pagi: null, cuaca_siang: null, cuaca_sore: null, catatan: '', kendala: '', dibuat_oleh: null }],
    kegiatan: [{ laporan_id: 'h1', rab_item_id: 'baru', volume: '2' }], jadwal: [],
  }
  const rab = { item: [item('a', '10', 600), item('b', '4', 1000)], itemCco: [{ ...item('baru', '0', 500), cco_item_id: 'ci1' }], komponen: [] }
  const proyek = { tanggal_mulai: '2026-08-03', durasi_hari: 14 }
  const cco = [{ id: 'c1', tanggal: '2026-08-03', status: 'disetujui' as const }, { id: 'c2', tanggal: '2026-08-10', status: 'disetujui' as const }]
  const isi = [
    { id: 'x', cco_id: 'c1', rab_item_id: 'a', volume_menjadi: 5 },
    { id: 'ci1', cco_id: 'c1', rab_item_id: null, volume_menjadi: 4 },
    { id: 'y', cco_id: 'c2', rab_item_id: 'baru', volume_menjadi: 8 },
  ]
  const r = ringkasProgres(rab, pg, proyek, '2026-08-05', volumeKontrak(cco.slice(0, 1), isi))
  // 5×600 + 4×1000 + 4×500 = 9.000
  expect(r.total).toBe(9000n)
  expect(r.item.map((i) => [i.id, i.volume, i.jumlah])).toEqual([['a', 5, 3000n], ['b', 4, 4000n], ['baru', 4, 2000n]])
  expect(r.progresFisik).toBeCloseTo(11.11, 2)
  // CCO berikutnya mengubah pekerjaan baru lewat baris pelaksanaannya
  expect(ringkasProgres(rab, pg, proyek, '2026-08-05', volumeKontrak(cco, isi)).item[2].volume).toBe(8)
  // Laporan sebelum CCO: pekerjaan baru belum ada
  expect(itemPelaksanaan(rab, volumeKontrak([], isi)).map((i) => i.id)).toEqual(['a', 'b'])
  expect(ringkasProgres(rab, pg, proyek, '2026-08-05').total).toBe(10000n)
})
