import { cariMirip, kategoriTampil, kelompokkanSd, kodeSdBerikut, perluDirapikan, pilihanKategori, rapikanNama, samaNama, tebakKategori } from './material-core'

test('kategori bawaan per jenis bila kosong', () => {
  expect(kategoriTampil({ jenis: 'upah', kategori: null, nama: 'Tukang kayu' })).toBe('Upah tenaga kerja')
  expect(kategoriTampil({ jenis: 'bahan', kategori: '  ', nama: 'Macan' })).toBe('Material lain-lain')
  expect(kategoriTampil({ jenis: 'bahan', kategori: 'Cat', nama: 'Semen' })).toBe('Cat')
})

test('kelompok: upah, material (abjad), alat; isi urut kode numerik', () => {
  const g = kelompokkanSd([
    { jenis: 'alat', kategori: null, nama: 'X', kode: 'E.01' }, { jenis: 'bahan', kategori: 'Kayu', nama: 'X', kode: 'M.10' },
    { jenis: 'bahan', kategori: 'Kayu', nama: 'X', kode: 'M.9' }, { jenis: 'bahan', kategori: 'Cat', nama: 'X', kode: 'M.01' }, { jenis: 'upah', kategori: null, nama: 'X', kode: 'L.01' },
  ])
  expect(g.map((x) => x.kategori)).toEqual(['Upah tenaga kerja', 'Cat', 'Kayu', 'Sewa alat'])
  expect(g[2].isi.map((x) => x.kode)).toEqual(['M.9', 'M.10'])
})

test('kode berikutnya per jenis', () => {
  expect(kodeSdBerikut('bahan', ['M.01', 'M.03', 'L.09', 'SDK-0001'])).toBe('M.04')
  expect(kodeSdBerikut('upah', [])).toBe('L.01')
  expect(kodeSdBerikut('alat', ['E.99'])).toBe('E.100')
})

test('kategori material ditebak dari nama; nama yang tidak dikenali tidak ditebak', () => {
  const t = (nama: string) => tebakKategori({ jenis: 'bahan', nama })
  expect(Object.fromEntries(['Semen Portland (PC)', 'Pasir pasang (quarry - lokasi pekerjaan)', 'Cat penutup (cat tembok interior)', 'Cat besi', 'Bata merah', 'Baja ringan C75 x 0,75 mm',
    'Besi hollow galvanis 40.40', 'Kabel NYM 3 x 2,5 mm²', 'Socket Conduit 20 mm', 'Kloset jongkok', 'Paku 12 cm', 'Kayu balok 6/12 kelas II', 'Minyak bekisting',
    'Talang Seng 1/2 lingkaran diameter 15cm', 'Ubin granit 40x40 cm', 'Gypsum board (120 cm x 240 cm x 9 mm)', 'Profil Kaca tebal 6 mm', 'Papan tulis whiteboard 120x240', 'Macan'].map((n) => [n, t(n)]))).toEqual({
    'Semen Portland (PC)': 'Semen dan agregat', 'Pasir pasang (quarry - lokasi pekerjaan)': 'Semen dan agregat', 'Cat penutup (cat tembok interior)': 'Cat dan pelapis', 'Cat besi': 'Cat dan pelapis',
    'Bata merah': 'Bata dan batako', 'Baja ringan C75 x 0,75 mm': 'Besi dan baja', 'Besi hollow galvanis 40.40': 'Besi dan baja', 'Kabel NYM 3 x 2,5 mm²': 'Listrik', 'Socket Conduit 20 mm': 'Listrik',
    'Kloset jongkok': 'Pipa dan sanitasi', 'Paku 12 cm': 'Paku, baut, dan kawat', 'Kayu balok 6/12 kelas II': 'Kayu dan bekisting', 'Minyak bekisting': 'Kayu dan bekisting',
    'Talang Seng 1/2 lingkaran diameter 15cm': 'Atap dan talang', 'Ubin granit 40x40 cm': 'Lantai dan keramik', 'Gypsum board (120 cm x 240 cm x 9 mm)': 'Plafon', 'Profil Kaca tebal 6 mm': 'Aluminium dan kaca',
    'Papan tulis whiteboard 120x240': 'Perabot', Macan: null,
  })
  expect(tebakKategori({ jenis: 'upah', nama: 'Tukang kayu' })).toBeNull()
})

test('pilihan kategori: daftar siap pakai + kategori kantor, lain-lain paling bawah', () => {
  const k = pilihanKategori('bahan', [{ jenis: 'bahan', kategori: 'Agregat', nama: 'Semen' }, { jenis: 'upah', kategori: 'Harian', nama: 'Pekerja' }])
  expect(k[0]).toBe('Agregat')
  expect(k.at(-1)).toBe('Material lain-lain')
  expect(k).not.toContain('Harian')
  expect(pilihanKategori('upah', [{ jenis: 'upah', kategori: 'Harian', nama: 'Pekerja' }])).toEqual(['Harian', 'Upah tenaga kerja'])
})

test('nama sama walau beda penulisan; ukuran, kelas, dan kata pendek harus persis', () => {
  for (const [a, b] of [['Klem 20 mm', 'klem 20mm'], ['Bata merah', 'Batamerah'], ['Semen Portland', 'Portland Semen'], ['Keramik 30x30', 'keramik 30 x 30'], ['Gypsum board', 'Gipsum board']]) expect(samaNama(a, b)).toBe(true)
  for (const [a, b] of [['Paku 10 cm', 'Paku 12 cm'], ['Kayu kelas II', 'Kayu kelas III'], ['Batu', 'Bata'], ['Pipa 1/2 inci', 'Pipa 12 inci'], ['Cat tembok interior', 'Cat tembok eksterior'], ['', '']]) expect(samaNama(a, b)).toBe(false)
})

const sd = (id: string, nama: string, u: object = {}) => ({ id, kode: id, nama, jenis: 'bahan' as const, satuan: 'kg', kategori: null, ...u })
test('cari yang mirip: sama persis dulu, lalu yang memuat; jenis lain dan ukuran lain tidak ikut', () => {
  const d = [sd('1', 'Semen Portland (PC)'), sd('2', 'Semen warna'), sd('3', 'Semen'), sd('4', 'Paku 12 cm'), sd('5', 'Tukang semen', { jenis: 'upah' })]
  expect(cariMirip('semen', 'bahan', d).map((s) => s.id)).toEqual(['3', '2', '1'])
  expect(cariMirip('Paku 10 cm', 'bahan', d)).toEqual([])
  expect(cariMirip('se', 'bahan', d)).toEqual([])
})

test('perlu dirapikan: tanpa kategori, tanpa harga, dan nama kembar dengan satuan sama', () => {
  const d = [sd('1', 'Macan'), sd('2', 'Semen'), sd('3', 'semen '), sd('4', 'Semen', { satuan: 'zak' }), sd('5', 'Entah', { kategori: 'Material lain-lain' })]
  const r = perluDirapikan(d, (id) => id !== '4', d)
  expect(Object.fromEntries(r)).toEqual({ 1: ['Belum ada kategori'], 2: ['Mirip 3'], 3: ['Mirip 2'], 4: ['Belum ada harga'] })
  expect([...perluDirapikan(d, () => true, null).keys()]).toEqual(['1'])
})

test('nama dirapikan tanpa mengubah ejaannya', () => expect(rapikanNama('  pipa  PVC 3 inci ')).toBe('Pipa PVC 3 inci'))
