import { BATAS_BERKAS, FOLDER_BERKAS, formatUkuran, namaAman, pathBerkas, tebakFolder, validasiBerkas, daftarBangunan, namaBangunanBaru } from './berkas-core'

test('nama aman untuk kunci storage: huruf, angka, titik, minus; ekstensi dijaga; tidak kosong; maksimal 100 karakter', () => {
  expect(namaAman('Gambar Kerja (rev 2).PDF')).toBe('Gambar-Kerja-rev-2.PDF')
  expect(namaAman('  ##  ')).toBe('berkas')
  expect(namaAman('Ruang Kelas — tampak.jpg')).toBe('Ruang-Kelas-tampak.jpg')
  expect(namaAman('a'.repeat(300) + '.xlsx')).toHaveLength(100)
  expect(namaAman('a'.repeat(300) + '.xlsx').endsWith('.xlsx')).toBe(true)
})

test('path berkas di folder proyek dengan id acak', () => {
  expect(pathBerkas('p1', 'u-1', 'SK Kepala.pdf')).toBe('p1/u-1/SK-Kepala.pdf')
})

test('validasi: kosong dan lebih dari 20 MB ditolak', () => {
  expect(BATAS_BERKAS).toBe(20 * 1024 * 1024)
  expect(validasiBerkas({ name: 'a.pdf', size: 0 })).toBe('a.pdf kosong.')
  expect(validasiBerkas({ name: 'b.pdf', size: BATAS_BERKAS + 1 })).toBe('b.pdf lebih dari 20 MB.')
  expect(validasiBerkas({ name: 'c.pdf', size: 1000 })).toBeNull()
})

test('ukuran mudah dibaca', () => {
  expect(formatUkuran(900)).toBe('900 B')
  expect(formatUkuran(1536)).toBe('1,5 KB')
  expect(formatUkuran(2.5 * 1024 * 1024)).toBe('2,5 MB')
})

test('folder ditebak dari jenis berkas; label folder lengkap', () => {
  expect(tebakFolder('denah.dwg', '')).toBe('gambar')
  expect(tebakFolder('foto.jpg', 'image/jpeg')).toBe('foto')
  expect(tebakFolder('RAB.xlsx', '')).toBe('lainnya')
  expect(Object.keys(FOLDER_BERKAS)).toEqual(['kontrak', 'gambar', 'administrasi', 'laporan', 'foto', 'lainnya'])
})

describe('bangunan foto eksterior', () => {
  test('daftar bangunan urut kemunculan, tanpa ganda; kosong = satu bangunan bawaan', () => {
    expect(daftarBangunan([])).toEqual(['Bangunan 1'])
    expect(daftarBangunan([{ bangunan: 'Gedung A' }, { bangunan: 'Gedung B' }, { bangunan: 'Gedung A' }], ['Bangunan 3'])).toEqual(['Gedung A', 'Gedung B', 'Bangunan 3'])
  })
  test('nama bangunan baru tidak bentrok', () => {
    expect(namaBangunanBaru(['Bangunan 1'])).toBe('Bangunan 2')
    expect(namaBangunanBaru(['Gedung A', 'Bangunan 2'])).toBe('Bangunan 3')
  })
})
