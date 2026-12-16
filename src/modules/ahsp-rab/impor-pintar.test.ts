import { parseRabPintar, ringkasImporPintar } from './impor-pintar'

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
    { kategori: 'persiapan', nama: 'Pekerjaan Persiapan', jumlah: 1, satuan: 'Ls' },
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

test('tanpa kepala tabel yang dikenali → galat jelas; baris tanpa harga & tanpa AHSP dilaporkan', () => {
  expect(parseRabPintar([['a', 'b'], [1, 2]], AHSP).galat[0].pesan).toMatch(/kolom Uraian dan Volume/)
  const r = parseRabPintar([['No', 'Uraian', 'Vol', 'Sat', 'Harga Satuan'], [1, 'Pekerjaan aneh', 3, 'm2', null]], AHSP)
  expect(r.galat).toEqual([{ baris: 2, pesan: 'Pekerjaan aneh: tidak cocok AHSP dan tidak ada harga satuan' }])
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

test('review: ringkasan impor menyebut kategori tiap menu supaya salah tebak terlihat sebelum disimpan', () => {
  const { data } = parseRabPintar(FILE, AHSP)
  expect(ringkasImporPintar(data, { persiapan: 'Persiapan', bangun_baru: 'Bangun baru', rehabilitasi: 'Rehabilitasi', perabot: 'Perabot' }))
    .toBe('2 menu (Persiapan: Pekerjaan Persiapan; Rehabilitasi: Rehabilitasi Ruang Kelas), 5 baris (2 cocok AHSP, 3 lumpsum)')
})
