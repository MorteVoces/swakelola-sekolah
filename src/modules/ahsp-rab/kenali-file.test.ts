import { kenaliFile } from './kenali-file'

const tabel = (judul: string, uraian: string): unknown[][] => [
  [judul], ['No', 'Uraian Pekerjaan', 'Volume', 'Satuan', 'Harga Satuan'], ['I', 'PEKERJAAN DINDING'], [1, uraian, 2, 'm2', 1000],
]

test('file berisi satu sheet per bangunan: tiap sheet jadi satu bangunan; rekap, volume, dan sheet tersembunyi dilewati', () => {
  const r = kenaliFile([
    { nama: 'REKAP', rows: tabel('REKAP', 'Jumlah semua') },
    { nama: 'RAB 3 R.Kelas', rows: tabel('PEMBANGUNAN RUANG KELAS', 'Bata') },
    { nama: 'RAB Perpus', rows: tabel('REHABILITASI', 'Cat') },
    { nama: 'BV Kelas', rows: tabel('', 'Hitungan') },
    { nama: 'Table 4', rows: tabel('', 'Sampah'), tersembunyi: true },
  ], [])
  if (r.jenis !== 'rab') throw new Error(r.jenis)
  expect(r.galat).toEqual([])
  expect(r.data.menu.map((m) => [m.nama, m.kategori, m.jumlah])).toEqual([['Ruang Kelas', 'bangun_baru', 3], ['Perpus', 'rehabilitasi', 1]])
  expect(r.data.item.map((i) => [i.menuIndex, i.uraian])).toEqual([[0, 'Bata'], [1, 'Cat']])
})

test('galat menyebut nama sheet', () => {
  const salah = tabel('', 'Cat'); salah[3][2] = 'dua'
  const r = kenaliFile([{ nama: 'RAB Kelas', rows: tabel('', 'Bata') }, { nama: 'RAB Perpus', rows: salah }], [])
  if (r.jenis !== 'rab') throw new Error(r.jenis)
  expect(r.galat[0].pesan).toMatch(/^RAB Perpus: Cat/)
})
