import type { HarianKirim } from './api-pengawasan'
import { bagiVolume, peringatanLebih, ringkasItemMinggu, susunKirimMingguan, tanggalMinggu, volumeDariPersen } from './mingguan-core'

const TGL = tanggalMinggu('2026-08-03', 2)
const KERJA = TGL.slice(0, 5)

test('tanggal satu minggu: tujuh hari mulai dari awal minggu ke-n', () => {
  expect(TGL).toEqual(['2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'])
})

test('bagi volume rata, sisa pembulatan ke hari terakhir, jumlah persis', () => {
  expect([...bagiVolume('18', KERJA).values()]).toEqual(['3.6', '3.6', '3.6', '3.6', '3.6'])
  const v = bagiVolume('10', KERJA.slice(0, 3))
  expect([...v.values()]).toEqual(['3.3333', '3.3333', '3.3334'])
  expect([...bagiVolume('0', KERJA).values()]).toEqual([])
  expect(bagiVolume('12,5', KERJA.slice(0, 2)).get(KERJA[1])).toBe('6.25')
})

test('ringkasan item seminggu: s.d. lalu, minggu ini, kumulatif, sisa, persen', () => {
  const r = ringkasItemMinggu({
    itemId: 'x', kontrak: 56, tanggalMinggu: TGL,
    kegiatan: [
      { rab_item_id: 'x', volume: 10, tanggal: '2026-08-05' },
      { rab_item_id: 'x', volume: 3, tanggal: '2026-08-11' },
      { rab_item_id: 'x', volume: 4, tanggal: '2026-08-12' },
      { rab_item_id: 'y', volume: 99, tanggal: '2026-08-12' },
      { rab_item_id: 'x', volume: 50, tanggal: '2026-08-20' },
    ],
  })
  expect(r).toEqual({ sdLalu: 10, mingguIni: 7, kumulatif: 17, sisa: 39, persen: (17 / 56) * 100 })
})

test('volume dari persen kontrak', () => {
  expect(volumeDariPersen('50', 56)).toBe('28')
  expect(volumeDariPersen('12,5', 10)).toBe('1.25')
  expect(volumeDariPersen('abc', 10)).toBe('')
})

const lama = (tanggal: string, x: string): HarianKirim => ({
  id: `h-${tanggal}`, proyek_id: 'p1', tanggal, cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah',
  catatan: 'Catatan lama', kendala: '', tenaga: [{ jenis: 'tukang', jumlah: 2 }], alat: [{ nama: 'Molen', jumlah: 1 }],
  material: [{ nama: 'Semen', satuan: 'zak', volume: '5', keterangan: '' }],
  kegiatan: [{ rab_item_id: 'X', volume: x }, { rab_item_id: 'Y', volume: '1' }],
})

test('simpan ulang mingguan tidak menggandakan volume; item lain dan isi lama tetap', () => {
  const ada = new Map(KERJA.map((t) => [t, lama(t, '3.6')]))
  let n = 0
  const hasil = susunKirimMingguan({
    proyekId: 'p1', tanggalMinggu: TGL, tanggalKerja: KERJA, ada,
    ubahItem: new Map([['X', '18']]), cuaca: new Map(), tenaga: new Map(), alat: null, buatId: () => `baru-${++n}`,
  })
  expect(hasil).toEqual([])
  const ubah = susunKirimMingguan({
    proyekId: 'p1', tanggalMinggu: TGL, tanggalKerja: KERJA, ada,
    ubahItem: new Map([['X', '20']]), cuaca: new Map(), tenaga: new Map(), alat: null, buatId: () => `baru-${++n}`,
  })
  expect(ubah).toHaveLength(5)
  for (const h of ubah) {
    expect(h.id).toBe(`h-${h.tanggal}`)
    expect(h.kegiatan).toEqual(expect.arrayContaining([{ rab_item_id: 'X', volume: '4' }, { rab_item_id: 'Y', volume: '1' }]))
    expect(h.kegiatan).toHaveLength(2)
    expect(h.alat).toEqual([{ nama: 'Molen', jumlah: 1 }])
    expect(h.catatan).toBe('Catatan lama')
    expect(h.material).toHaveLength(1)
  }
})

test('tanggal tanpa laporan dibuat baru hanya bila ada isian; cuaca & tenaga diganti; volume 0 menghapus item', () => {
  let n = 0
  const ada = new Map([[KERJA[0], lama(KERJA[0], '2')]])
  const hasil = susunKirimMingguan({
    proyekId: 'p1', tanggalMinggu: TGL, tanggalKerja: KERJA.slice(0, 2), ada,
    ubahItem: new Map([['X', '0'], ['Z', '4']]),
    cuaca: new Map([[KERJA[1], 'hujan' as const]]),
    tenaga: new Map([[KERJA[1], [{ jenis: 'pekerja' as const, jumlah: 3 }]]]),
    alat: [{ nama: 'Stamper', jumlah: 1 }], buatId: () => `baru-${++n}`,
  })
  expect(hasil.map((h) => h.tanggal)).toEqual([KERJA[0], KERJA[1]])
  const [a, b] = hasil
  expect(a.kegiatan).toEqual([{ rab_item_id: 'Y', volume: '1' }, { rab_item_id: 'Z', volume: '2' }])
  expect(a.alat).toEqual([{ nama: 'Stamper', jumlah: 1 }])
  expect(b).toMatchObject({ id: 'baru-1', proyek_id: 'p1', cuaca_pagi: 'hujan', cuaca_siang: 'hujan', cuaca_sore: 'hujan', catatan: '', material: [] })
  expect(b.tenaga).toEqual([{ jenis: 'pekerja', jumlah: 3 }])
  expect(b.kegiatan).toEqual([{ rab_item_id: 'Z', volume: '2' }])
})

test('peringatan kumulatif melebihi kontrak', () => {
  expect(peringatanLebih(60, 56)).toBe('Kumulatif jadi 60, lebih dari volume kontrak 56. Periksa angkanya, atau usulkan CCO bila memang bertambah.')
  expect(peringatanLebih(56, 56)).toBeNull()
  expect(peringatanLebih(60.5, 56)).toContain('60,5')
})
