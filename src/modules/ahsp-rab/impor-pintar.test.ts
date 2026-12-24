import { bangunanDariSheet, judulRomawi, kategoriLama, parseRabPintar } from './impor-pintar'

const AHSP = [{ kode: 'A.4.4.1.10', uraian: 'Pemasangan 1 m2 dinding bata merah', satuan: 'm2' }]

const FILE: unknown[][] = [
  ['RENCANA ANGGARAN BIAYA'],
  ['Kegiatan : Revitalisasi SDN 1'],
  [],
  ['NO', 'URAIAN PEKERJAAN', 'KODE ANALISA', 'VOLUME', 'SATUAN', 'HARGA SATUAN (Rp)', 'JUMLAH HARGA (Rp)'],
  [1, 2, 3, 4, 5, 6, 7],
  ['A', 'PEKERJAAN PERSIAPAN', null, null, null, null, null],
  [1, 'Papan nama proyek', null, 1, 'ls', 750000, 750000],
  [2, 'Pembersihan lokasi', null, '1,00', 'ls', '1.500.000', '1.500.000'],
  ['', 'Sub Total A', null, null, null, null, 2250000],
  ['B', 'REHABILITASI RUANG KELAS (2 Ruang)', null, null, null, null, null],
  ['I', 'Pekerjaan Dinding', null, null, null, null, null],
  [1, 'Pemasangan 1 m2 dinding bata merah', null, 12.5, 'm2', 125885, 1573563],
  [2, 'Plesteran 1:4', 'X.9.9', 20, 'm2', 51622, 1032440],
  ['II', 'Pekerjaan Atap', null, null, null, null, null],
  [1, 'Rangka atap baja ringan', 'A.4.4.1.10', 70, 'm2', 271540, 19007800],
  [],
  ['', 'JUMLAH TOTAL', null, null, null, null, 23863803],
  ['', 'Terbilang : dua puluh tiga juta'],
]

test('impor pintar: kepala tabel dikenali, judul → menu, romawi → kelompok, item dengan AHSP cocok atau lumpsum', () => {
  const { data, galat, ringkas } = parseRabPintar(FILE, AHSP)
  expect(galat).toEqual([])
  expect(data.menu).toEqual([
    { kategori: 'management', nama: 'Pekerjaan Persiapan', jumlah: 1, satuan: 'Ls' },
    { kategori: 'rehabilitasi', nama: 'Rehabilitasi Ruang Kelas', jumlah: 2, satuan: 'Ruang' },
  ])
  expect(data.item.map((i) => [i.menuIndex, i.kelompok, i.uraian, i.kode_ahsp, String(i.volume), i.harga_manual])).toEqual([
    [0, '', 'Papan nama proyek', null, '1000000', 750000n],
    [0, '', 'Pembersihan lokasi', null, '1000000', 1500000n],
    [1, 'Pekerjaan Dinding', 'Pemasangan 1 m2 dinding bata merah', 'A.4.4.1.10', '12500000', null],
    [1, 'Pekerjaan Dinding', 'Plesteran 1:4', null, '20000000', 51622n],
    [1, 'Pekerjaan Atap', 'Rangka atap baja ringan', 'A.4.4.1.10', '70000000', null],
  ])
  expect(ringkas).toEqual({ menu: 2, item: 5, ahsp: 2, lumpsum: 3 })
})

test('tanpa kepala tabel yang dikenali → galat jelas; baris tanpa harga & tanpa analisa tetap masuk untuk dipilih nanti', () => {
  expect(parseRabPintar([['a', 'b'], [1, 2]], AHSP).galat[0].pesan).toMatch(/kolom Uraian dan Volume/)
  const r = parseRabPintar([['No', 'Uraian', 'Vol', 'Sat', 'Harga Satuan'], [1, 'Pekerjaan aneh', 3, 'm2', null]], AHSP)
  expect(r.galat).toEqual([])
  expect(r.data.item[0]).toMatchObject({ uraian: 'Pekerjaan aneh', kode_ahsp: null, harga_manual: 0n })
})

test('judul C (huruf ketiga) tidak dikira romawi 100; penanda di depan uraian juga dikenali', () => {
  const rows: unknown[][] = [
    ['No', 'Uraian Pekerjaan', 'Volume', 'Sat', 'Harga Satuan'],
    ['', 'A. PERSIAPAN'], [1, 'Papan nama', 1, 'ls', 750000],
    ['', 'B. RUANG KELAS 1'], [1, 'Cat dinding', 10, 'm2', 30000],
    ['C', 'TOILET'], ['I', 'Pekerjaan sanitasi'], [1, 'Kloset', 2, 'bh', 1500000],
    ['', 'II. Pekerjaan lantai'], [1, 'Keramik', 9, 'm2', 150000],
  ]
  const { data } = parseRabPintar(rows, AHSP)
  expect(data.menu.map((m) => m.nama)).toEqual(['Persiapan', 'Ruang Kelas 1', 'Toilet'])
  expect(data.item.map((i) => [i.menuIndex, i.kelompok])).toEqual([[0, ''], [1, ''], [2, 'Pekerjaan sanitasi'], [2, 'Pekerjaan lantai']])
})

test('review: baris bernomor bervolume kosong tetapi bersatuan/berharga dilaporkan, tidak dijadikan sub-judul', () => {
  const rows: unknown[][] = [
    ['No', 'Uraian', 'Volume', 'Sat', 'Harga Satuan'],
    ['A', 'REHABILITASI BANGUNAN RUANG KELAS (3 ruang)'],
    [1, 'Mobilisasi', null, 'ls', 500000],
    [2, 'Bongkar plafon', 10, 'm2', 20000],
  ]
  const { data, galat } = parseRabPintar(rows, AHSP)
  expect(galat).toEqual([{ baris: 3, pesan: 'Mobilisasi: volume kosong' }])
  expect(data.item.map((i) => [i.uraian, i.kelompok])).toEqual([['Bongkar plafon', '']])
})

test('review: kategori menu — "Rehabilitasi bangunan" tetap rehabilitasi; pembangunan / ruang baru = bangun baru', () => {
  const rows: unknown[][] = [
    ['No', 'Uraian', 'Volume', 'Sat', 'Harga Satuan'],
    ['A', 'REHABILITASI BANGUNAN RUANG KELAS (3 ruang)'], [1, 'Cat', 1, 'ls', 1],
    ['B', 'PEMBANGUNAN RUANG KELAS'], [1, 'Cat', 1, 'ls', 1],
    ['C', 'RUANG GURU BARU'], [1, 'Cat', 1, 'ls', 1],
    ['D', 'BANGUNAN TOILET'], [1, 'Cat', 1, 'ls', 1],
  ]
  expect(parseRabPintar(rows, AHSP).data.menu.map((m) => m.kategori)).toEqual(['rehabilitasi', 'bangun_baru', 'bangun_baru', 'rehabilitasi'])
})

test('nama sheet jadi nama, jumlah, dan kategori bangunan', () => {
  const b = (s: string, j = '') => { const r = bangunanDariSheet(s, j); return [r.kategori, r.nama, r.jumlah, r.satuan] }
  expect(b('RAB 3 R.Kelas', 'PEMBANGUNAN RUANG KELAS')).toEqual(['bangun_baru', 'Ruang Kelas', 3, 'Ruang'])
  expect(b('RAB Perpus')).toEqual(['rehabilitasi', 'Perpus', 1, 'Ruang'])
  expect(b('Biaya Managemen', 'Pembangunan')).toEqual(['management', 'Biaya Managemen', 1, 'Ls'])
  expect(b('Sanitasi')[0]).toBe('sanitasi')
  expect(b('Mebeler Kelas')[0]).toBe('perabot')
})

test('satu sheet satu bangunan: romawi jadi judul, huruf jadi sub judul yang mulai lagi dari A di tiap judul', () => {
  const rows: unknown[][] = [
    ['No', 'Uraian', 'Volume', 'Sat', 'Harga Satuan'],
    ['I', 'PEKERJAAN BETON'], ['A', 'Pondasi'], [1, 'Galian', 1, 'm3', 1000], ['B', 'Sloof'], [1, 'Beton', 2, 'm3', 2000],
    ['II', 'PEKERJAAN ATAP'], ['A', 'Rangka'], [1, 'Baja ringan', 3, 'm2', 3000],
  ]
  expect(judulRomawi(rows)).toBe(true)
  expect(judulRomawi(FILE)).toBe(false)
  const { data, galat } = parseRabPintar(rows, AHSP, bangunanDariSheet('RAB Perpus', ''))
  expect(galat).toEqual([])
  expect(data.menu).toHaveLength(1)
  expect(data.item.map((i) => i.kelompok)).toEqual(['PEKERJAAN BETON › Pondasi', 'PEKERJAAN BETON › Sloof', 'PEKERJAAN ATAP › Rangka'])
})

test('huruf kecil di bawah judul romawi = sub judul, bukan bangunan baru (bentuk ekspor aplikasi)', () => {
  const { data, galat } = parseRabPintar([
    ['No', 'Uraian', 'Volume', 'Sat', 'Harga Satuan'],
    ['A', 'RUANG KELAS'], ['I', 'Pekerjaan beton'], ['a', 'Pondasi'], [1, 'Galian', 1, 'm3', 1000], ['b', 'Sloof'], [1, 'Beton', 2, 'm3', 2000],
    ['B', 'TOILET'], ['I', 'Pekerjaan sanitasi'], [1, 'Kloset', 2, 'bh', 1500000],
  ], AHSP)
  expect(galat).toEqual([])
  expect(data.menu).toHaveLength(2)
  expect(data.item.map((i) => i.kelompok)).toEqual(['Pekerjaan beton › Pondasi', 'Pekerjaan beton › Sloof', 'Pekerjaan sanitasi'])
})

test('database lama: Management dan Sanitasi dimasukkan ke kategori yang sudah dikenal', () => {
  const m = (kategori: 'management' | 'sanitasi' | 'perabot') => ({ kategori, nama: 'X', jumlah: 1, satuan: 'Ls' })
  expect(kategoriLama({ menu: [m('management'), m('sanitasi'), m('perabot')] }).menu.map((x) => x.kategori)).toEqual(['persiapan', 'bangun_baru', 'perabot'])
})
